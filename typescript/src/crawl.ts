import { JSDOM } from 'jsdom'
import pLimit from 'p-limit';


type ExtractedPageData = {
    url: string;
    heading: string;
    first_paragraph: string;
    outgoing_links: string[];
    image_urls: string[];
}

type PageList = Record<string, number>;
type PageContent = Record<string, ExtractedPageData>;

function normalizeURL(urlString: string): string {
  const urlObj = new URL(urlString);
  const hostPath = `${urlObj.hostname}${urlObj.pathname}`;
  if (hostPath.length > 0 && hostPath.slice(-1) === "/") {
    return hostPath.slice(0, -1);
  }
  return hostPath;
}

function getHeadingFromHTML(html: string): string {
    const dom = new JSDOM(html);
  const headings = dom.window.document.querySelectorAll('h1');
  if (headings.length > 0) {
    return headings[0].textContent || '';
  }
    return '';
}

function getFirstParagraphFromHTML(html: string): string {
    const dom = new JSDOM(html);
    const main = dom.window.document.querySelector('main');
    let paragraphs: NodeListOf<HTMLParagraphElement>;
    if (main) {
        paragraphs = main.querySelectorAll('p');
    } else {
        paragraphs = dom.window.document.querySelectorAll('p');
    }
    if (paragraphs.length > 0) {
        return paragraphs[0].textContent || '';
    }
    return '';
}

function getURLsFromHTMLTag(html: string, baseURL: string, tag: string, attr: string): string[] {
    const dom = new JSDOM(html);
    const urls: string[] = [];

    const elements = dom.window.document.querySelectorAll(tag);
    elements.forEach((element) => {
        const url = element.getAttribute(attr);
        if (url) {
            try {
                const validUrl: string = new URL(url, baseURL).href; // Validate URL
                if (validUrl.startsWith('http')) { // Ensure URL is within the same domain
                    urls.push(validUrl);
                }
            } catch (err) {
                // TODO: Ignore invalid URLs until we can use a debug log.
            }
        }
    });
    return urls;
}


function getURLsFromHTML(html: string, baseURL: string): string[] {
        return getURLsFromHTMLTag(html, baseURL, 'a', 'href');
}

function getImagesFromHTML(html: string, baseURL: string): string[] {
        return getURLsFromHTMLTag(html, baseURL, 'img', 'src');
}
function extractPageData(html: string, pageURL: string): ExtractedPageData {
  return {
    url: pageURL,
    heading: getHeadingFromHTML(html),
    first_paragraph: getFirstParagraphFromHTML(html),
    outgoing_links: getURLsFromHTML(html, pageURL),
    image_urls: getImagesFromHTML(html, pageURL),
  };
}

async function getHTML(url: string): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

    try {
        console.log(`Fetching ${url}`);
        const response = await fetch(url,
            { headers: { 'User-Agent': 'BootCrawler/1.0' }, signal: controller.signal, });
        if (response.status >= 400) {
            throw new Error(`Request failed with status: ${response.status}`);
        }
        const contentType = response.headers.get('Content-Type') ?? '';
        if (!contentType.includes('text/html')) {
            throw new Error(`Expected text/html but got: ${contentType}`);
        }
        const html = await response.text();
        return html;
    } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
            throw new Error("Request timed out");
        } else {
            throw err;
        }
    } finally {
        clearTimeout(timeoutId);
    }
}

function isString(str: any): boolean {
    return str !== null && typeof(str) === 'string' && str.trim() !== '';
}

async function crawlPage(
  baseURL: string,
  currentURL: string,
  pages: PageList = {},
): Promise<PageList> {
    if (!isString(baseURL) || !isString(currentURL)) {
        throw new Error('baseURL and currentURL should be valid string');
    }
    // Get a normalized version of the currentURL.
    const normUrl: string = normalizeURL(currentURL);
    // Make sure the currentURL is on the same domain as the baseURL.
    // If it's not, just return the current pages.
    if (!normUrl.startsWith(normalizeURL(baseURL))) {
        return pages;
    }
    // If the pages object already has an entry for the normalized version of the current URL,
    // just increment the count and return the current pages.
    if (normUrl in pages) {
        pages[normUrl]++;
        return pages;
    }
    // Otherwise, add an entry to the pages object for the normalized version of the current URL, and set the count to 1.
    pages[normUrl] = 1;
    // Get the HTML from the current URL using our getHTML function, and add a print statement so you can watch your crawler in real-time.
    let html: string;
    try {
        html = await getHTML(currentURL);
    } catch (err) {
        console.log(`Error fetching ${currentURL}: ${err}`);
        return pages;
    }
    // Assuming all went well with the fetch request in the new function, get all the URLs from the response body HTML.
    const data: ExtractedPageData = extractPageData(html, currentURL);
    console.log(`Crawled ${data.url} with title: ${data.heading}`);
    // Recursively crawl each URL you found on the page and update the pages to keep an aggregate count.
    for (const url of data.outgoing_links) {
        try {
            await crawlPage(baseURL, url, pages);
        } catch (err) {
            console.log(`Error crawling ${url}: ${err}`);
        }
    }
    // Finally, return the updated pages object.
    return pages;
}

class ConcurrentCrawler {
    private limit: ReturnType<typeof pLimit>;
    private baseURL: string;
    private pages: Record<string, ExtractedPageData>;
    private maxPages: number;
    private shouldStop: boolean;
    private allTasks: Set<Promise<void>>;

    constructor(baseURL: string, pages: PageContent, concurrency: number, maxPages: number) {
        this.baseURL = baseURL;
        this.pages = pages;
        this.limit = pLimit(concurrency);
        this.maxPages = maxPages;
        this.shouldStop = false;
        this.allTasks = new Set();
    }

    private addPageVisit(normalizedURL: string): boolean {
        if (this.shouldStop) {
            return false;
        }
        if (Object.keys(this.pages).length >= this.maxPages) {
            this.shouldStop = true;
            console.log('Reached maximum number of pages to crawl.');
            return false;
        }
        return true;
    }

    private async getHTML(currentURL: string): Promise<string> {
        return await this.limit(async () => {
            return getHTML(currentURL);
        });
    }

    private async crawlPage(currentURL: string): Promise<void> {
        if (this.shouldStop) {
            return;
        }
        // Get a normalized version of the currentURL.
        const normUrl: string = normalizeURL(currentURL);
        // Make sure the currentURL is on the same domain as the baseURL.
        // If it's not, just return the current pages.
        if (!normUrl.startsWith(normalizeURL(this.baseURL))) {
            return;
        }
        // Call your new addPageVisit method, if it is not a new page return early
        if (!this.addPageVisit(normUrl)) {
            return;
        }
        this.pages[normUrl] = null;
        // Get the HTML from the current URL using your new getHTML method
        const html = await this.getHTML(currentURL);
        // Get all the data from the response body HTML
        const data = extractPageData(html, currentURL);
        this.pages[normUrl] = data;
        // Create an array of promises for each URL by calling this.crawlPage(nextURL)
        const crawlPromises = data.outgoing_links.map((url) => this.crawlPage(url));
        // Use Promise.all() to await all the concurrent crawl promises
        await Promise.all(crawlPromises);
    }

    public async crawl(): Promise<PageContent> {
        await this.crawlPage(this.baseURL);
        return this.pages;
    }
}

async function crawlSiteAsync(baseURL: string, concurrency: number, maxPages: number): Promise<PageContent> {
    const crawler = new ConcurrentCrawler(baseURL, {}, concurrency, maxPages);
    return crawler.crawl();
}

export {
    normalizeURL,
    getHeadingFromHTML,
    getFirstParagraphFromHTML,
    getURLsFromHTML,
    getImagesFromHTML,
    extractPageData,
    ExtractedPageData,
    getHTML,
    crawlPage,
    ConcurrentCrawler,
    crawlSiteAsync,
    PageList,
    PageContent,
};

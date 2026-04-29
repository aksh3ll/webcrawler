import { argv } from 'node:process';
import { crawlSiteAsync, PageContent } from './crawl.js';
import { writeJSONReport } from './report.js';

async function main(args: string[]) {
    if (args.length != 5) {
        console.log('# usage: npm run start <URL> <maxConcurrency> <maxPages>');
        process.exit(1);
    }
    const baseURL = args[2];
    const concurrency = parseInt(args[3], 10);
    const maxPages = parseInt(args[4], 10);
    console.log(`Starting crawler on ${baseURL} with concurrency ${concurrency} and max pages ${maxPages}`);
    try {
        const pages: PageContent = await crawlSiteAsync(baseURL, concurrency, maxPages);
        console.log(`pages: ${Object.keys(pages).length}`);
        writeJSONReport(pages, 'report.json');
        console.log('Wrote JSON report to report.json');
        console.log("Finished crawling.");
            const firstPage = Object.values(pages)[0];
            if (firstPage) {
            console.log(
                `First page record: ${firstPage["url"]} - ${firstPage["heading"]}`,
            );
        }
    } catch (err) {
        console.log(err);
        process.exit(1);
    }
}

main(argv);

import { expect, test } from 'vitest'
import { normalizeURL, getHeadingFromHTML, getFirstParagraphFromHTML, getURLsFromHTML, getImagesFromHTML, extractPageData } from './crawl.js'

test('normalizes URL by removing trailing slash', () => {
  expect(normalizeURL('https://example.com/')).toBe('example.com')
})

test('normalizes URL by keeping path', () => {
  expect(normalizeURL('https://example.com/path')).toBe('example.com/path')
})

test('normalizes URL by removing trailing slash from path', () => {
  expect(normalizeURL('https://example.com/path/')).toBe('example.com/path')
})

test('normalizes URL by keeping query parameters', () => {
  expect(normalizeURL('https://example.com/path?query=123')).toBe('example.com/path')
})

test('normalizes URL by keeping hash', () => {
  expect(normalizeURL('https://example.com/path#section')).toBe('example.com/path')
})


test("getHeadingFromHTML basic", () => {
  const inputBody = `<html><body><h1>Test Title</h1></body></html>`;
  const actual = getHeadingFromHTML(inputBody);
  const expected = "Test Title";
  expect(actual).toEqual(expected);
});

test("getFirstParagraphFromHTML main priority", () => {
  const inputBody = `
    <html><body>
      <p>Outside paragraph.</p>
      <main>
        <p>Main paragraph.</p>
      </main>
    </body></html>
  `;
  const actual = getFirstParagraphFromHTML(inputBody);
  const expected = "Main paragraph.";
  expect(actual).toEqual(expected);
});

test('extracts heading from HTML', () => {
  const html = '<html><body><h1>Test Heading</h1></body></html>';
  expect(getHeadingFromHTML(html)).toBe('Test Heading');
})

test('returns empty string if no heading is found', () => {
  const html = '<html><body><p>No heading here</p></body></html>';
  expect(getHeadingFromHTML(html)).toBe('');
})

test('extracts first paragraph from HTML', () => {
  const html = '<html><body><main><p>First paragraph</p><p>Second paragraph</p></main></body></html>';
  expect(getFirstParagraphFromHTML(html)).toBe('First paragraph');
})

test('returns empty string if no paragraph is found', () => {
  const html = '<html><body><main><h1>No paragraphs here</h1></main></body></html>';
  expect(getFirstParagraphFromHTML(html)).toBe('');
})

test('extracts first paragraph from HTML when main is not present', () => {
  const html = '<html><body><p>First paragraph</p><p>Second paragraph</p></body></html>';
  expect(getFirstParagraphFromHTML(html)).toBe('First paragraph');
})

test('returns empty string if no paragraph is found and main is not present', () => {
  const html = '<html><body><h1>No paragraphs here</h1></body></html>';
  expect(getFirstParagraphFromHTML(html)).toBe('');
})

test("getURLsFromHTML absolute", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><a href="/path/one"><span>Boot.dev</span></a></body></html>`;

  const actual = getURLsFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/path/one"];

  expect(actual).toEqual(expected);
});

test('extracts URLs from HTML', () => {
  const html = `
    <html><body>
      <a href="https://example.com/page1">Page 1</a>
      <a href="/page2">Page 2</a>
      <a href="javascript:invalid-url()">Invalid URL</a>
    </body></html>
  `;
  const baseURL = 'https://example.com';
  const expected = ['https://example.com/page1', 'https://example.com/page2'];
  expect(getURLsFromHTML(html, baseURL)).toEqual(expected);
})

test('returns empty array if no URLs are found', () => {
  const html = '<html><body><p>No links here</p></body></html>';
  const baseURL = 'https://example.com';
  expect(getURLsFromHTML(html, baseURL)).toEqual([]);
})

test('handles relative URLs correctly', () => {
  const html = `
    <html><body>
      <a href="/page1">Page 1</a>
      <a href="page2">Page 2</a>
    </body></html>
  `;
  const baseURL = 'https://example.com';
  const expected = ['https://example.com/page1', 'https://example.com/page2'];
  expect(getURLsFromHTML(html, baseURL)).toEqual(expected);
})

test("getImagesFromHTML relative", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `<html><body><img src="/logo.png" alt="Logo"></body></html>`;

  const actual = getImagesFromHTML(inputBody, inputURL);
  const expected = ["https://crawler-test.com/logo.png"];

  expect(actual).toEqual(expected);
});

test("extractPageData basic", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <h1>Test Title</h1>
      <p>This is the first paragraph.</p>
      <a href="/link1">Link 1</a>
      <img src="/image1.jpg" alt="Image 1">
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);
  const expected = {
    url: "https://crawler-test.com",
    heading: "Test Title",
    first_paragraph: "This is the first paragraph.",
    outgoing_links: ["https://crawler-test.com/link1"],
    image_urls: ["https://crawler-test.com/image1.jpg"],
  };

  expect(actual).toEqual(expected);
});

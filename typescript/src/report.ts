import fs from 'node:fs';
import path from 'node:path';
import { PageContent } from './crawl.js';

export function writeJSONReport(
  pageData: PageContent,
  filename = "report.json",
): void {
    const sorted = Object.values(pageData).sort((a, b) => a.url.localeCompare(b.url));
    const outputPath = path.resolve(process.cwd(), filename);
    fs.writeFileSync(outputPath, JSON.stringify(sorted, null, 2), 'utf8');
}

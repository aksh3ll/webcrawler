import { argv } from 'node:process';
import { crawlPage, getHTML } from './crawl.js';

async function main(args: string[]) {
    if (args.length != 3) {
        console.log('Expected one and only one URL argument');
        process.exit(1);
    }
    const baseURL = args[2];
    console.log(`Starting crawler on ${baseURL}`);
    try {
        const pages: Record<string, number> = await crawlPage(baseURL, baseURL);
        // pretty print the pages object
        console.log(JSON.stringify(pages, null, 2));
    } catch (err) {
        console.log(err);
        process.exit(1);
    }
}

main(argv);

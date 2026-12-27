import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = (process.env.SITE_URL || 'https://onlinecharadesgenerator.com').replace(/\/+$/, '');
const HOST = new URL(SITE_URL).hostname;
const INDEXNOW_KEY = 'c8f4a2e9b1d7403e8a5c6f2d9b4e1a73';
const sitemapPath = path.join(__dirname, '..', 'dist', 'sitemap.xml');

const xml = fs.readFileSync(sitemapPath, 'utf8');
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);

const payload = {
  host: HOST,
  key: INDEXNOW_KEY,
  keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
  urlList,
};

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

const text = await res.text();
console.log(`IndexNow POST -> HTTP ${res.status} (${urlList.length} URLs)${text ? ': ' + text : ''}`);
if (!res.ok && res.status !== 202) {
  process.exit(1);
}

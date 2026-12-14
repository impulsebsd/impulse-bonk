/**
 * Serves dist/ and loads it in headless Chromium.
 * Fails on uncaught page errors or a missing title screen.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function contentType(file) {
  return TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

async function assertStatic() {
  const index = await readFile(path.join(root, 'index.html'), 'utf8');
  if (!index.includes('Impulse Bonk')) {
    throw new Error('dist/index.html is missing the Impulse Bonk title');
  }
  if (/KRUNKEDBONK/i.test(index)) {
    throw new Error('dist/index.html still contains the old title');
  }
  await stat(path.join(root, 'manifest.webmanifest'));
  await stat(path.join(root, 'favicon.svg'));
  await stat(path.join(root, 'icons', 'icon-192.png'));
}

const server = createServer(async (req, res) => {
  const raw = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
  const rel = raw === '/' ? 'index.html' : raw.replace(/^\/+/, '');
  const file = path.resolve(root, rel);
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await assertStatic();

await new Promise((resolve) => {
  server.listen(0, '127.0.0.1', resolve);
});
const address = server.address();
if (!address || typeof address === 'string') {
  throw new Error('smoke server failed to bind');
}
const origin = `http://127.0.0.1:${address.port}/`;

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/local/bin/google-chrome',
].filter((candidate) => typeof candidate === 'string' && candidate.length > 0 && existsSync(candidate));

const launchOptions = { headless: true };
if (chromeCandidates[0]) {
  launchOptions.executablePath = chromeCandidates[0];
}

const browser = await chromium.launch(launchOptions);
const pageErrors = [];
try {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport });
    page.on('pageerror', (err) => {
      pageErrors.push(`${viewport.width}x${viewport.height} ${err.message}`);
    });
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/WebGL|THREE\.|gpu/i.test(text)) return;
      pageErrors.push(`${viewport.width}x${viewport.height} console: ${text}`);
    });
    const response = await page.goto(origin, { waitUntil: 'networkidle', timeout: 30000 });
    if (!response || !response.ok()) {
      throw new Error(`page load failed (${response?.status() ?? 'no response'})`);
    }
    await page.waitForSelector('.kb-logo', { timeout: 20000 });
    const title = await page.title();
    if (title !== 'Impulse Bonk') {
      throw new Error(`unexpected document title: ${title}`);
    }
    const logo = await page.locator('.kb-logo').innerText();
    if (!/IMPULSE/i.test(logo) || !/BONK/i.test(logo)) {
      throw new Error(`title screen logo was: ${logo}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

if (pageErrors.length > 0) {
  throw new Error(`console/page errors:\n${pageErrors.join('\n')}`);
}

console.log('smoke ok', origin);

// Renders client/public/icons/icon.svg into the PNG app icons.
// Run: CHROME_PATH=/path/to/chromium node scripts/make-icons.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const dir = new URL('../client/public/icons/', import.meta.url);
const svg = fs.readFileSync(new URL('icon.svg', dir), 'utf8');
const b = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {}) });
const p = await b.newPage();
// maskable icons keep the art inside the central 80% safe zone
const out = [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['apple-touch-icon.png', 180, 1], ['favicon-32.png', 32, 1], ['icon-maskable-512.png', 512, 0.78]];
for (const [name, size, scale] of out) {
  await p.setViewportSize({ width: size, height: size });
  const inner = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
  const art = scale === 1 ? inner : `<div style="width:${size}px;height:${size}px;background:#050914;display:flex;align-items:center;justify-content:center">${svg.replace('<svg ', `<svg width="${Math.round(size * scale)}" height="${Math.round(size * scale)}" `).replace(/<rect[^>]*\/>/, '<rect width="512" height="512" fill="#050914"/>')}</div>`;
  await p.setContent(`<html><body style="margin:0;background:#050914">${art}</body></html>`);
  await p.screenshot({ path: new URL(name, dir).pathname, omitBackground: false, clip: { x: 0, y: 0, width: size, height: size } });
}
await b.close();
console.log('icons written');

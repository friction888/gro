// Draws the app icon PNGs from static/icon.svg (run once after changing the icon: node scripts/app-icons.mjs), and
// the browser extension's (toolbar and right-click menu, owner 2026-10-23).
// "Maskable" is the full square with the logo inside the middle 60%, for systems that cut their own shape.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const svg = readFileSync('static/icon.svg', 'utf8');
const maskable = svg.replace('rx="112" ', '').replace('scale(5.818)', 'scale(4.727)');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, src, size] of [['icon-192.png', svg, 192], ['icon-512.png', svg, 512], ['icon-maskable-512.png', maskable, 512], ['apple-touch-icon.png', maskable, 180], ...[16, 32, 48, 128].map((s) => [`../extension/icon-${s}.png`, svg, s])]) {
	await page.setViewportSize({ width: size, height: size });
	await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${src}`);
	await page.screenshot({ path: `static/${file}`, omitBackground: true });
}
await browser.close();

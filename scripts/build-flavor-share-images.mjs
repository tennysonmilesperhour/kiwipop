#!/usr/bin/env node
/**
 * Builds the 1200x630 share card for each flavor page (/flavors/<slug>)
 * from the flavor's existing product photo and its canonical copy in
 * lib/flavors.ts. Output: public/og/flavors/<sku>.png, committed.
 *
 * Static files on purpose: an earlier generated /opengraph-image route
 * served a cached empty PNG, so share cards are plain assets.
 *
 * Run after changing a flavor's name, tagline, color or photo:
 *   node scripts/build-flavor-share-images.mjs
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FLAVORS, FLAVOR_IMG } from '../lib/flavors.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public/og/flavors');

const WIDTH = 1200;
const HEIGHT = 630;
const PHOTO_WIDTH = 460;

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cardSvg(flavor) {
  const lines = flavor.display.split('\n');
  const nameSize = 92;
  const nameTop = 250;
  const nameLines = lines
    .map(
      (line, i) =>
        `<text x="72" y="${nameTop + i * (nameSize + 8)}" font-size="${nameSize}" font-weight="700" fill="${
          i === lines.length - 1 ? flavor.color : '#f4efff'
        }">${escapeXml(line)}${i === lines.length - 1 ? '.' : ''}</text>`,
    )
    .join('');
  const tagTop = nameTop + (lines.length - 1) * (nameSize + 8) + 70;
  return `<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family="Inter, sans-serif">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0a12"/>
      <stop offset="1" stop-color="#1a0f2e"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
  <circle cx="84" cy="92" r="12" fill="${flavor.color}"/>
  <text x="112" y="102" font-size="28" font-weight="700" fill="${flavor.color}">KIWI POP</text>
  ${nameLines}
  <text x="72" y="${tagTop}" font-size="24" fill="#9a90b8">${escapeXml(flavor.flavor)}</text>
  <text x="72" y="570" font-size="22" font-weight="700" fill="#8a80a8" letter-spacing="1">&lt;1G SUGAR  ·  ~35 CAL  ·  VEGAN</text>
</svg>`;
}

async function buildCard(flavor) {
  const photoPath = FLAVOR_IMG[flavor.sku];
  if (!photoPath) throw new Error(`no product photo for ${flavor.sku}`);
  const photo = await sharp(path.join(root, 'public', photoPath))
    .resize(PHOTO_WIDTH, HEIGHT, { fit: 'cover', position: 'attention' })
    .toBuffer();

  const out = path.join(outDir, `${flavor.sku.toLowerCase()}.png`);
  await sharp(Buffer.from(cardSvg(flavor)))
    .composite([{ input: photo, left: WIDTH - PHOTO_WIDTH, top: 0 }, {
      input: Buffer.from(
        `<svg width="6" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg"><rect width="6" height="${HEIGHT}" fill="${flavor.color}"/></svg>`,
      ),
      left: WIDTH - PHOTO_WIDTH,
      top: 0,
    }])
    .png({ palette: true, quality: 90, compressionLevel: 9 })
    .toFile(out);
  return out;
}

await mkdir(outDir, { recursive: true });
for (const flavor of FLAVORS) {
  const out = await buildCard(flavor);
  console.log(path.relative(root, out));
}

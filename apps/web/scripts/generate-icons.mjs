// Generates every web and Android icon from the brand SVGs in assets/brand/.
// Usage: npm run icons -w apps/web
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = path.join(webDir, 'assets', 'brand');
const publicDir = path.join(webDir, 'public');
const resDir = path.resolve(webDir, '..', 'android', 'app', 'src', 'main', 'res');

const BRAND_BLUE = '#2B7AF9';
const SPLASH_BACKGROUND = '#FFFFFF';
// Splash logo size as a fraction of the screen's short side.
const SPLASH_LOGO_RATIO = 0.1333;
// Android adaptive icons show ~72dp of a 108dp layer; scaling the face by
// 72/108 makes the masked launcher icon match ascuita_redonda.svg.
const ADAPTIVE_FACE_SCALE = 72 / 108;

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const SPLASH_SIZES = {
  'drawable': [480, 320],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
};

const readBrand = (name) => readFile(path.join(brandDir, `ascuita_${name}.svg`), 'utf8');
const innerSvg = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

function renderPng(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

// ICO files may embed PNG images directly (supported since Windows Vista).
function buildIco(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

async function write(file, data) {
  await writeFile(file, data);
  console.log('  ' + path.relative(webDir, file));
}

const [cuadrada, squircle, redonda, cara] = await Promise.all(
  ['cuadrada', 'squircle', 'redonda', 'cara'].map(readBrand),
);

const adaptiveForeground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <g transform="translate(512 512) scale(${ADAPTIVE_FACE_SCALE}) translate(-512 -512)">${innerSvg(cara)}</g>
</svg>`;

function splashSvg(width, height) {
  const logo = Math.round(Math.min(width, height) * SPLASH_LOGO_RATIO);
  const x = Math.round((width - logo) / 2);
  const y = Math.round((height - logo) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${SPLASH_BACKGROUND}"/>
  <svg x="${x}" y="${y}" width="${logo}" height="${logo}" viewBox="0 0 1024 1024">${innerSvg(squircle)}</svg>
</svg>`;
}

console.log('Web (public/):');
await write(path.join(publicDir, 'icon.svg'), redonda);
await write(
  path.join(publicDir, 'favicon.ico'),
  buildIco([16, 32, 48].map((size) => ({ size, data: renderPng(redonda, size) }))),
);
await write(path.join(publicDir, 'apple-touch-icon.png'), renderPng(cuadrada, 180));
await write(path.join(publicDir, 'icon-192.png'), renderPng(squircle, 192));
await write(path.join(publicDir, 'icon-512.png'), renderPng(squircle, 512));
await write(path.join(publicDir, 'icon-512-maskable.png'), renderPng(cuadrada, 512));

console.log('Android launcher icons:');
for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = path.join(resDir, `mipmap-${density}`);
  await write(path.join(dir, 'ic_launcher.png'), renderPng(squircle, 48 * scale));
  await write(path.join(dir, 'ic_launcher_round.png'), renderPng(redonda, 48 * scale));
  await write(path.join(dir, 'ic_launcher_foreground.png'), renderPng(adaptiveForeground, 108 * scale));
}
await write(
  path.join(resDir, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${BRAND_BLUE}</color>
</resources>
`,
);

console.log('Android splash screens:');
for (const [folder, [width, height]] of Object.entries(SPLASH_SIZES)) {
  await write(path.join(resDir, folder, 'splash.png'), renderPng(splashSvg(width, height), width));
}

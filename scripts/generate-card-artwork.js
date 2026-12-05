import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { assembleMapCatalog } from '../src/map-catalog.js';
import { cardArtworkPath } from '../src/card-artwork.js';

const palettes = [
  ['#22213e', '#664acc', '#b8a5ff'],
  ['#153738', '#226d64', '#9ee0cc'],
  ['#3b1e32', '#943c64', '#fbc1da'],
  ['#183655', '#316e9c', '#9fe2fb'],
  ['#442e23', '#91613e', '#f7d6a8'],
  ['#303841', '#576777', '#d1e2f3'],
  ['#2f2645', '#77618b', '#efcff4'],
  ['#283b33', '#567953', '#d2ebb7'],
];

const escape = (text) => text.replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);

function titleLines(name) {
  const lines = [];
  let line = '';
  for (const word of name.split(/\s+/)) {
    if (line && (line + ' ' + word).length > 26) {
      lines.push(line);
      line = '';
    }
    line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function artwork({ bank, name, id }) {
  const bankHash = createHash('sha256').update(bank).digest();
  const [dark, mid, light] = palettes[bankHash[0] % palettes.length];
  const design = createHash('sha256').update(id).digest()[0] % 4;
  const x = 277 + design * 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <defs>
      <linearGradient id="surface" x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/>
      </linearGradient>
      <clipPath id="edge"><rect width="320" height="200" rx="21"/></clipPath>
    </defs>
    <g clip-path="url(#edge)" font-family="DejaVu Sans, Arial, sans-serif">
      <rect width="320" height="200" fill="url(#surface)"/>
      <circle cx="${x}" cy="74" r="119" fill="${light}" opacity=".09"/>
      <circle cx="${x + 10}" cy="84" r="84" fill="none" stroke="${light}" opacity=".22" stroke-width="2"/>
      <circle cx="${x + 10}" cy="84" r="62" fill="none" stroke="${light}" opacity=".23" stroke-width="2"/>
      <path d="M213 214 353 73" stroke="${light}" stroke-width="46" opacity=".10"/>
      <rect x="1" y="1" width="318" height="198" rx="20" fill="none" stroke="white" opacity=".15" stroke-width="2"/>
      <text x="22" y="39" font-size="17" font-weight="700" fill="white">${escape(bank)}</text>
      <rect x="23" y="63" width="40" height="30" rx="7" fill="${light}" fill-opacity=".86"/>
      <path d="M24 73h12v-9m-12 20h12v8m26-19H50v-9m12 20H50v8" fill="none" stroke="${dark}" stroke-opacity=".45" stroke-width="1.5"/>
      ${titleLines(name).map((line, index) => `<text x="22" y="${134 + index * 19}" font-size="16" font-weight="600" fill="white">${escape(line)}</text>`).join('')}
      <text x="22" y="180" font-size="8.5" letter-spacing="1.15" fill="${light}">PRODUCT ILLUSTRATION</text>
    </g>
  </svg>`;
}

const directory = new URL('../public/card-art/', import.meta.url);
const { cards } = assembleMapCatalog();
await mkdir(directory, { recursive: true });
for (let start = 0; start < cards.length; start += 12) {
  await Promise.all(cards.slice(start, start + 12).map(async (card) => {
    const route = cardArtworkPath(card.id);
    if (!route) throw new Error(`Unsupported card artwork ID: ${card.id}`);
    const destination = new URL(route.split('/').at(-1), directory);
    await sharp(Buffer.from(artwork(card))).png({ palette: true, compressionLevel: 9 }).toFile(fileURLToPath(destination));
  }));
}
console.log(`Generated ${cards.length} original card PNGs.`);

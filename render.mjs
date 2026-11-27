import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { embedFingerprintPixels } from './fingerprint.mjs';

const require = createRequire(import.meta.url);
function loadSharp() {
  try { return require('sharp'); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return require(join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));
  }
}
const sharp = loadSharp();

export const pageGeometry = { width: 1160, height: 850, maxRadius: 290 };
const { width, height } = pageGeometry;
const xml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));

function folio([title, ...lines], x, y, index) {
  return `<g transform="translate(${x} ${y})">
    <text x="0" y="0" fill="#76563d" font-size="14" letter-spacing="2">FOL. ${String(index + 1).padStart(2, '0')}</text>
    <path d="M0 13h315" stroke="#9b7b53" stroke-opacity=".65"/>
    <text x="0" y="43" fill="#352d21" font-size="25" font-weight="bold">${xml(title)}</text>
    ${lines.map((line, row) => `<text x="0" y="${75 + row * 27}" fill="#40372a" font-size="17">${xml(line)}</text>`).join('')}
  </g>`;
}

function pageSvg(original) {
  const sections = original.folios.map((section, index) => folio(section, 55 + (index % 3) * 365, 230 + Math.floor(index / 3) * 180, index)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Georgia,serif">
    <defs><linearGradient id="paper" x1="0" y1="0" x2="100%" y2="100%"><stop stop-color="#fff7e5"/><stop offset="1" stop-color="#ead4aa"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#paper)"/>
    <rect x="17" y="17" width="1126" height="816" fill="none" stroke="#97734e" stroke-opacity=".7"/>
    <rect x="24" y="24" width="1112" height="802" fill="none" stroke="#97734e" stroke-opacity=".35"/>
    <path d="M63 70h250m534 0h250M63 174h1034M63 755h1034" stroke="#8e6e4d" stroke-opacity=".7"/>
    <text x="580" y="75" fill="#876740" font-size="14" letter-spacing="5" text-anchor="middle">BIBLIOTHECA VALLENRODIANA</text>
    <text x="580" y="131" fill="#3a2c22" font-size="48" letter-spacing="5" text-anchor="middle">${xml(original.heading)}</text>
    <text x="580" y="154" fill="#6c5540" font-size="14" letter-spacing="3" text-anchor="middle">${xml(original.imprint)}</text>
    ${sections}
    <text x="580" y="791" fill="#876740" font-size="13" letter-spacing="4" text-anchor="middle">SPECIMEN ARCHIVI</text>
  </svg>`;
}

const rgba = (data, w, h) => sharp(data, { raw: { width: w, height: h, channels: 4 } });

export function geometryFor(width, height) {
  return { width, height, maxRadius: Math.max(18, Math.floor(Math.min(Math.min(width, height) * .342, 340))) };
}

export async function normalizePage(input) {
  const { data, info } = await sharp(input, { limitInputPixels: 20_000_000, failOn: 'error' }).rotate()
    .resize({ width: 1320, height: 1440, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' }).png().toBuffer({ resolveWithObject: true });
  if (Math.min(info.width, info.height) < 120) throw new Error('Page is too small');
  return { data, geometry: geometryFor(info.width, info.height) };
}

export async function prepareRaster(input, code) {
  const { data: pixels, info } = await sharp(input).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const blurred = await rgba(pixels, width, height).resize({ width: 65, height: 86, fit: 'inside' }).blur(1.3).png().toBuffer();
  if (code) embedFingerprintPixels(pixels, width, height, code);
  return { pixels, width, height, blurred };
}

export async function preparePage(original, code) {
  return prepareRaster(Buffer.from(pageSvg(original)), code);
}

export function fullPagePng(page) {
  return rgba(page.pixels, page.width, page.height).png().toBuffer();
}

export async function circularPng(page, centerX, centerY, radius) {
  const { width, height } = page;
  const size = radius * 2;
  const out = Buffer.alloc(size * size * 4);
  for (let localY = 0; localY < size; localY += 1) {
    const sourceY = centerY - radius + localY;
    if (sourceY < 0 || sourceY >= height) continue;
    const dy = localY + .5 - radius;
    const halfChord = Math.sqrt(Math.max(0, radius ** 2 - dy ** 2));
    const first = Math.max(0, Math.ceil(radius - halfChord - .5), radius - centerX);
    const end = Math.min(size, Math.floor(radius + halfChord + .5), width - centerX + radius);
    if (first >= end) continue;
    const rowStart = (sourceY * width + centerX - radius) * 4;
    page.pixels.copy(out, (localY * size + first) * 4, rowStart + first * 4, rowStart + end * 4);
  }
  return rgba(out, size, size).png().toBuffer();
}

export async function makePdf(source) {
  const pages = Array.isArray(source) ? source : [source];
  const stream = (definition, bytes) => Buffer.concat([Buffer.from(`${definition} /Length ${bytes.length} >>\nstream\n`), bytes, Buffer.from('\nendstream')]);
  const children = pages.map((_, index) => `${3 + 3 * index} 0 R`).join(' ');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${children}] /Count ${pages.length} >>`];
  for (const [index, page] of pages.entries()) {
    const { width, height } = page;
    const data = await rgba(page.pixels, width, height).flatten({ background: '#fff' }).jpeg({ quality: 99, chromaSubsampling: '4:4:4' }).toBuffer();
    const scale = 812 / Math.max(width, height);
    const pageWidth = Math.round(width * scale);
    const pageHeight = Math.round(height * scale);
    const imageRef = 4 + 3 * index;
    const content = Buffer.from(`q\n${pageWidth} 0 0 ${pageHeight} 15 15 cm\n/Im0 Do\nQ\n`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth + 30} ${pageHeight + 30}] /Resources << /XObject << /Im0 ${imageRef} 0 R >> >> /Contents ${imageRef + 1} 0 R >>`,
      stream(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, data),
      stream('<<', content),
    );
  }
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const offsets = [0];
  let size = parts[0].length;
  for (const [index, object] of objects.entries()) {
    offsets.push(size);
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), Buffer.from(object), Buffer.from('\nendobj\n')]);
    parts.push(chunk);
    size += chunk.length;
  }
  const xref = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  parts.push(Buffer.from(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`));
  return Buffer.concat(parts);
}

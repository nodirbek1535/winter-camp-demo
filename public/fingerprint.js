const COLUMNS = 8;
const COMPACT = { rows: 6, prefix: '110010110100', suffix: '', minDifference: 2, minQuality: 4 };
const LEGACY = { rows: 8, prefix: '101101000011010110100110', suffix: '0110', minDifference: 4, minQuality: 4 };
const MAX_EDGE = 1500;

export function fingerprintDimensions(legacy = false) {
  return { columns: COLUMNS, rows: (legacy ? LEGACY : COMPACT).rows };
}

function checksum(number) {
  let crc = 0x5c91;
  for (let shift = 19; shift >= 0; shift -= 1) {
    const carry = (crc >>> 15) ^ ((number >>> shift) & 1);
    crc = ((crc << 1) ^ (carry ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}

export function fingerprintPattern(code, legacy = false) {
  if (typeof code !== 'string' || code.length !== 9 || !/^VC-[0-9]{6}$/.test(code)) throw new TypeError('Invalid issuance code');
  const { prefix, suffix } = legacy ? LEGACY : COMPACT;
  const number = Number(code.slice(3));
  return Uint8Array.from(prefix + number.toString(2).padStart(20, '0') + checksum(number).toString(2).padStart(16, '0') + suffix, Number);
}

function estimateSamples(data, width, height) {
  const luma = new Uint8Array(width * height);
  for (let i = 0; i < luma.length; i += 1) {
    const offset = i * 4;
    const brightness = (77 * data[offset] + 150 * data[offset + 1] + 29 * data[offset + 2]) >>> 8;
    // Composite transparency over the same white used by the image decoder.
    const alpha = data[offset + 3];
    luma[i] = Math.round((alpha * brightness + (255 - alpha) * 255) / 255);
  }
  return luma;
}

function fromSamples(luma, start, offsets, format) {
  const { prefix, suffix, rows, minDifference, minQuality } = format;
  // Most image content fails within a handful of sync bits; defer allocations until those match.
  for (let i = 1; i < prefix.length; i += 1) {
    const difference = contrastAt(luma, start, offsets, i);
    if (Math.abs(difference) < minDifference || (difference > 0) !== (prefix[i] === '1')) return null;
  }
  const contrasts = [];
  let payload = '';
  for (let i = prefix.length; i < COLUMNS * rows; i += 1) {
    const difference = contrastAt(luma, start, offsets, i);
    if (Math.abs(difference) < minDifference) return null;
    payload += difference > 0 ? '1' : '0';
    contrasts.push(Math.abs(difference));
  }
  if (!payload.endsWith(suffix)) return null;
  const number = Number.parseInt(payload.slice(0, 20), 2);
  if (number > 999999 || checksum(number) !== Number.parseInt(payload.slice(20, 36), 2)) return null;
  contrasts.sort((a, b) => a - b);
  const quality = contrasts[Math.floor(contrasts.length / 4)];
  if (quality < minQuality) return null;
  return { code: `VC-${String(number).padStart(6, '0')}`, quality };
}

function contrastAt(luma, start, offsets, bit) {
  const i = bit * 4;
  return (luma[start + offsets[i]] - luma[start + offsets[i + 1]] - luma[start + offsets[i + 2]] + luma[start + offsets[i + 3]]) / 2;
}

function scanSize(luma, width, height, cell, match) {
  const extentX = Math.ceil(COLUMNS * cell);
  const compactY = Math.ceil(COMPACT.rows * cell);
  const legacyY = Math.ceil(LEGACY.rows * cell);
  if (extentX > width || compactY > height) return true;
  const step = Math.max(1, Math.floor(cell / 4));
  const offsets = new Int32Array(COLUMNS * LEGACY.rows * 4);
  for (let i = 0; i < COLUMNS * LEGACY.rows; i += 1) {
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    const left = Math.floor((column + .25) * cell);
    const right = Math.floor((column + .75) * cell);
    const top = Math.floor((row + .25) * cell) * width;
    const bottom = Math.floor((row + .75) * cell) * width;
    offsets.set([top + left, top + right, bottom + left, bottom + right], i * 4);
  }
  for (let y = 0; y + compactY <= height; y += step) {
    for (let x = 0; x + extentX <= width; x += step) {
      const start = y * width + x;
      // Reject most non-mark pixels on the first positive sync bit.
      const first = contrastAt(luma, start, offsets, 0);
      if (first < COMPACT.minDifference) continue;
      const second = contrastAt(luma, start, offsets, 1);
      const format = second >= COMPACT.minDifference ? COMPACT :
        cell >= 4 && y + legacyY <= height && first >= LEGACY.minDifference && second <= -LEGACY.minDifference ? LEGACY : null;
      if (!format) continue;
      const candidate = fromSamples(luma, start, offsets, format);
      if (candidate && !match(candidate, x + extentX / 2, y + format.rows * cell / 2, extentX)) return false;
    }
  }
  return true;
}

/** Recover a subtle issuance code from an axis-aligned copy or screenshot. */
export function decodeFingerprintPixels(data, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 25 || height < 19 ||
      width * height > MAX_EDGE * MAX_EDGE || data?.length !== width * height * 4) return null;
  const luma = estimateSamples(data, width, height);
  const sizes = [8, 10, 12, 6, 5, 4, 16, 20];
  for (let cell = 3.1; cell <= 36; cell *= 1.04) sizes.push(cell);
  let code = null;
  let evidence = 0;
  const matches = [];
  const record = (candidate, x, y, extent) => {
    if (code && code !== candidate.code) return false;
    code = candidate.code;
    evidence = Math.max(evidence, candidate.quality);
    if (!matches.some((match) => Math.hypot(match.x - x, match.y - y) < extent / 2)) matches.push({ x, y });
    return true;
  };
  for (const cell of sizes) {
    if (!scanSize(luma, width, height, cell, record)) return null;
  }
  if (!code) return null;
  return { code, matches: matches.length, confidence: matches.length > 1 ? 'high' : 'checked', contrast: Math.round(evidence * 10) / 10 };
}

export async function decodeFingerprintBlob(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const resize = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * resize));
    canvas.height = Math.max(1, Math.round(bitmap.height * resize));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return decodeFingerprintPixels(data, width, height);
  } finally {
    bitmap.close();
  }
}

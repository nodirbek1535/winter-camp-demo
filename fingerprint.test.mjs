import test from 'node:test';
import assert from 'node:assert/strict';
import { embedFingerprintPixels } from './fingerprint.mjs';
import { decodeFingerprintPixels } from './public/fingerprint.js';

const width = 1160;
const height = 850;
const code = 'VC-483216';

function plainPaper(w = width, h = height) {
  const image = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const shade = (x + y + (x * y % 23)) / (w + h);
      const offset = (y * w + x) * 4;
      image.set([250 - 10 * shade, 243 - 15 * shade, 227 - 19 * shade, 255], offset);
    }
  }
  return image;
}

function resizeToScreen(image, scale, xOffset, yOffset) {
  const w = Math.ceil(width * scale) + xOffset + 23;
  const h = Math.ceil(height * scale) + yOffset + 17;
  const screen = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < Math.floor(height * scale); y += 1) {
    for (let x = 0; x < Math.floor(width * scale); x += 1) {
      const sx = Math.floor(x / scale);
      const sy = Math.floor(y / scale);
      const source = (sy * width + sx) * 4;
      const destination = ((y + yOffset) * w + x + xOffset) * 4;
      screen.set(image.subarray(source, source + 4), destination);
    }
  }
  return { screen, w, h };
}

function crop(image, startX, startY, w, h) {
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const offset = ((startY + y) * width + startX) * 4;
    pixels.set(image.subarray(offset, offset + w * 4), y * w * 4);
  }
  return pixels;
}

test('recognizes subtle repetitions throughout the page and rejects unmarked pixels', () => {
  const plain = plainPaper();
  const marked = embedFingerprintPixels(plain.slice(), width, height, code);
  const result = decodeFingerprintPixels(marked, width, height);
  assert.equal(result.code, code);
  assert.ok(result.matches >= 35);
  assert.equal(result.confidence, 'high');
  assert.equal(decodeFingerprintPixels(plain, width, height), null);
  assert.ok(marked.every((value, index) => Math.abs(value - plain[index]) <= 11));
});

test('recovers from a center crop without any original page border', () => {
  const image = embedFingerprintPixels(plainPaper(), width, height, code);
  const w = 240;
  const h = 170;
  const cropped = crop(image, 458, 336, w, h);
  assert.equal(decodeFingerprintPixels(cropped, w, h)?.code, code);
});

test('reads previous four-corner images', () => {
  const image = embedFingerprintPixels(plainPaper(), width, height, code, { legacy: true });
  const result = decodeFingerprintPixels(image, width, height);
  assert.equal(result.code, code);
  assert.equal(result.matches, 4);
});

test('finds marks after axis-aligned resize and arbitrary offset', () => {
  const image = embedFingerprintPixels(plainPaper(), width, height, code);
  for (const scale of [.47, .63, .79, 1.06]) {
    const { screen, w, h } = resizeToScreen(image, scale, 131, 57);
    assert.equal(decodeFingerprintPixels(screen, w, h)?.code, code, `scale = ${scale}`);
  }
});

test('does not choose between two conflicting complete marks', () => {
  const image = embedFingerprintPixels(plainPaper(), width, height, code, { legacy: true, positions: [[41, 51], [301, 60]] });
  embedFingerprintPixels(image, width, height, 'VC-123456', { cell: 8, positions: [[151, 60]] });
  assert.equal(decodeFingerprintPixels(image, width, height), null);
});

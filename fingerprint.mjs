import { fingerprintDimensions, fingerprintPattern } from './public/fingerprint.js';

function gridAxis(length, patch, spacing) {
  const margin = length > 450 ? 30 : 12;
  const span = length - patch - margin * 2;
  const steps = Math.floor(span / Math.max(patch + 32, spacing));
  if (steps < 1) return [Math.floor((length - patch) / 2)];
  return Array.from({ length: steps + 1 }, (_, index) => margin + Math.round(index * span / steps));
}

function legacyPositions(width, height, extent) {
  const margin = width >= 800 && height >= 500 ? 36 : 12;
  const right = width - extent - margin;
  const bottom = height - extent - margin;
  if (right < margin || bottom < margin) return [[Math.floor((width - extent) / 2), Math.floor((height - extent) / 2)]];
  if (right - margin < extent || bottom - margin < extent) return [[margin, margin]];
  return [[margin, margin], [right, margin], [margin, bottom], [right, bottom]];
}

function inkInterference(data, width, x, y, cell, columns, rows) {
  const sample = (column, row) => {
    const i = (row * width + column) * 4;
    return (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >>> 8;
  };
  let trouble = 0;
  for (let row = 0; row < rows; row += 1) {
    const top = y + Math.floor((row + .25) * cell);
    const bottom = y + Math.floor((row + .75) * cell);
    for (let column = 0; column < columns; column += 1) {
      const left = x + Math.floor((column + .25) * cell);
      const right = x + Math.floor((column + .75) * cell);
      const contrast = sample(left, top) - sample(right, top) - sample(left, bottom) + sample(right, bottom);
      if (Math.abs(contrast) >= 7) trouble += 1;
    }
  }
  return trouble;
}

function compactPositions(data, width, height, cell, columns, rows) {
  const patchWidth = columns * cell;
  const patchHeight = rows * cell;
  const xs = gridAxis(width, patchWidth, 137);
  const ys = gridAxis(height, patchHeight, 118);
  const stagger = Math.floor((xs[1] - xs[0]) / 4) || 0;
  const nearby = [[0, 0], [0, 16], [0, -16], [12, 0], [-12, 0], [0, 28], [0, -28], [17, 22], [-17, -22]];
  return ys.flatMap((y, row) => xs.map((x, column) => {
    const atEdge = column === 0 || column === xs.length - 1;
    const staggeredX = row % 2 === 1 && !atEdge ? x + stagger : x;
    let best = [staggeredX, y];
    let leastInk = Infinity;
    for (const [dx, dy] of nearby) {
      const left = staggeredX + dx;
      const top = y + dy;
      if (left < 0 || top < 0 || left + patchWidth > width || top + patchHeight > height) continue;
      const interference = inkInterference(data, width, left, top, cell, columns, rows);
      if (interference >= leastInk) continue;
      best = [left, top];
      leastInk = interference;
      if (leastInk === 0) break;
    }
    return best;
  }));
}

export function embedFingerprintPixels(data, width, height, code, {
  legacy = false, cell = legacy ? 10 : 8, strength = .045, positions,
} = {}) {
  const { columns, rows } = fingerprintDimensions(legacy);
  if (!Number.isInteger(width) || !Number.isInteger(height) || !Number.isInteger(cell) || cell < 4 || cell % 2 ||
      width < columns * cell || height < rows * cell || !Number.isFinite(strength) || strength <= 0 || strength > 1 ||
      data?.length !== width * height * 4) {
    throw new TypeError('Invalid fingerprint raster dimensions or options');
  }
  const bits = fingerprintPattern(code, legacy);
  const locations = positions ?? (legacy ? legacyPositions(width, height, columns * cell) : compactPositions(data, width, height, cell, columns, rows));
  const half = cell / 2;
  for (const [x, y] of locations) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + cell * columns > width || y + cell * rows > height) throw new RangeError('Fingerprint lies outside the image');
    for (const [index, bit] of bits.entries()) {
      const left = x + (index % columns) * cell;
      const top = y + Math.floor(index / columns) * cell;
      for (let dy = 0; dy < cell; dy += 1) {
        for (let dx = 0; dx < cell; dx += 1) {
          const light = (dx < half) === (dy < half) ? bit : 1 - bit;
          const target = light ? [255, 255, 255] : [21, 17, 10];
          const offset = ((top + dy) * width + left + dx) * 4;
          for (let channel = 0; channel < 3; channel += 1) {
            data[offset + channel] = Math.round(data[offset + channel] * (1 - strength) + target[channel] * strength);
          }
        }
      }
    }
  }
  return data;
}

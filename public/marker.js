// The four colored reference squares define the orientation and perspective of the grid.
const CORNERS = 4;
const ROWS = 6;
const COLUMNS = 8;
const MAX_COMPONENTS_PER_CORNER = 6;
const MAX_IMAGE_EDGE = 1500;

function cornerColor(red, green, blue) {
  if (red > 80 && blue > 95 && red - green > 39 && blue - green > 49 && red > blue * .49 && blue > red * .55) return 4;
  if (red > 100 && red - green > 46 && red - blue > 41 && red > green * 1.30 && red > blue * 1.28) return 1;
  if (green > 65 && green - red > 25 && green - blue > 23 && green > red * 1.19 && green > blue * 1.14) return 2;
  if (blue > 95 && blue - red > 39 && blue - green > 38 && blue > red * 1.28 && blue > green * 1.20) return 3;
  return 0;
}

function findCorners(data, width, height) {
  const size = width * height;
  const labels = new Uint8Array(size);
  for (let pixel = 0; pixel < size; pixel += 1) {
    const offset = pixel * 4;
    if (data[offset + 3] > 160) labels[pixel] = cornerColor(data[offset], data[offset + 1], data[offset + 2]);
  }

  const groups = Array.from({ length: CORNERS }, () => []);
  const queue = new Uint32Array(size);
  for (let start = 0; start < size; start += 1) {
    const color = labels[start];
    if (!color) continue;
    let head = 0;
    let tail = 1;
    let sumX = 0;
    let sumY = 0;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    queue[0] = start;
    labels[start] = 0;
    while (head < tail) {
      const pixel = queue[head++];
      const x = pixel % width;
      const y = (pixel - x) / width;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const west = pixel - 1;
      const east = pixel + 1;
      const north = pixel - width;
      const south = pixel + width;
      if (x > 0 && labels[west] === color) { labels[west] = 0; queue[tail++] = west; }
      if (x < width - 1 && labels[east] === color) { labels[east] = 0; queue[tail++] = east; }
      if (y > 0 && labels[north] === color) { labels[north] = 0; queue[tail++] = north; }
      if (y < height - 1 && labels[south] === color) { labels[south] = 0; queue[tail++] = south; }
    }
    const boxWidth = 1 + maxX - minX;
    const boxHeight = 1 + maxY - minY;
    if (tail < 4 || tail > size * .04 || tail < boxWidth * boxHeight * .22 || Math.max(boxWidth, boxHeight) > Math.min(boxWidth, boxHeight) * 6) continue;
    const group = groups[color - 1];
    if (group.length === MAX_COMPONENTS_PER_CORNER && tail <= group.at(-1).area) continue;
    group.push({ x: sumX / tail, y: sumY / tail, area: tail });
    group.sort((first, second) => second.area - first.area);
    if (group.length > MAX_COMPONENTS_PER_CORNER) group.pop();
  }
  return groups;
}

function distance(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function turn(first, second, third) {
  return (second.x - first.x) * (third.y - second.y) - (second.y - first.y) * (third.x - second.x);
}

function plausibleGeometry(tl, tr, bl, br) {
  const top = distance(tl, tr) / (COLUMNS - 1);
  const bottom = distance(bl, br) / (COLUMNS - 1);
  const left = distance(tl, bl) / (ROWS - 1);
  const right = distance(tr, br) / (ROWS - 1);
  const minCell = Math.min(top, bottom, left, right);
  if (minCell < 2.2 || Math.max(top, bottom, left, right) > minCell * 4) return false;

  const corners = [tl, tr, br, bl];
  const bends = corners.map((first, index) => turn(first, corners[(index + 1) % CORNERS], corners[(index + 2) % CORNERS]));
  const bendSign = Math.sign(bends[0]);
  if (bends.some((bend) => Math.sign(bend) !== bendSign || Math.abs(bend) < minCell * minCell * 7)) return false;

  const cellAreas = [top * left, top * right, bottom * right, bottom * left];
  return corners.every((corner, index) => corner.area >= cellAreas[index] * .05 && corner.area <= cellAreas[index] * 1.75);
}

function projector(tl, tr, bl, br) {
  const dx1 = tr.x - br.x;
  const dy1 = tr.y - br.y;
  const dx2 = bl.x - br.x;
  const dy2 = bl.y - br.y;
  const dx3 = tl.x - tr.x - bl.x + br.x;
  const dy3 = tl.y - tr.y - bl.y + br.y;
  const divisor = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(divisor) < 1) return null;
  const gx = (dx3 * dy2 - dy3 * dx2) / divisor;
  const gy = (dy3 * dx1 - dx3 * dy1) / divisor;
  if ([1 + gx, 1 + gy, 1 + gx + gy].some((scale) => scale < .25 || scale > 4)) return null;
  return (column, row) => {
    const u = column / (COLUMNS - 1);
    const v = row / (ROWS - 1);
    const scale = 1 + gx * u + gy * v;
    return {
      x: (tl.x + ((1 + gx) * tr.x - tl.x) * u + ((1 + gy) * bl.x - tl.x) * v) / scale,
      y: (tl.y + ((1 + gx) * tr.y - tl.y) * u + ((1 + gy) * bl.y - tl.y) * v) / scale,
    };
  };
}

function sampleBrightness(data, width, height, project, column, row) {
  let sum = 0;
  for (const yOffset of [-.15, 0, .15]) {
    for (const xOffset of [-.15, 0, .15]) {
      const point = project(column + xOffset, row + yOffset);
      const x = Math.round(point.x);
      const y = Math.round(point.y);
      if (x < 0 || x >= width || y < 0 || y >= height) return null;
      const offset = (y * width + x) * 4;
      sum += (data[offset] * 299 + data[offset + 1] * 587 + data[offset + 2] * 114) / 1000;
    }
  }
  return sum / 9;
}

function readGrid(data, width, height, project) {
  const samples = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 1; column < COLUMNS - 1; column += 1) {
      const luminance = sampleBrightness(data, width, height, project, column, row);
      if (luminance === null) return null;
      samples.push(luminance);
    }
  }
  const sorted = [...samples].sort((first, second) => first - second);
  const dark = sorted[2];
  const light = sorted.at(-2);
  if (light - dark < 35) return null;
  const threshold = (light + dark) / 2;
  const bits = samples.map((sample) => sample < threshold ? '1' : '0').join('');
  if (!bits.endsWith('1011')) return null;
  const number = Number.parseInt(bits.slice(0, 20), 2);
  const capturedChecksum = Number.parseInt(bits.slice(20, 32), 2);
  const expectedChecksum = ((number * 4051) ^ ((number * 13) >>> 5) ^ 0xa53) & 0xfff;
  if (number > 999999 || capturedChecksum !== expectedChecksum) return null;
  return `VC-${String(number).padStart(6, '0')}`;
}

export function decodeMarkerPixels(data, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 12 || height < 12 || data?.length !== width * height * 4) return null;
  const groups = findCorners(data, width, height);
  if (groups.some((group) => group.length === 0)) return null;
  const [topLeft, topRight, bottomLeft, bottomRight] = groups;
  let match = null;
  for (const tl of topLeft) {
    for (const tr of topRight) {
      for (const bl of bottomLeft) {
        for (const br of bottomRight) {
          if (!plausibleGeometry(tl, tr, bl, br)) continue;
          const project = projector(tl, tr, bl, br);
          if (!project) continue;
          const code = readGrid(data, width, height, project);
          if (!code) continue;
          if (match && match !== code) return null;
          match = code;
        }
      }
    }
  }
  return match;
}

export async function decodePhotoMarker(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const resize = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * resize));
    canvas.height = Math.max(1, Math.round(bitmap.height * resize));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    return decodeMarkerPixels(pixels.data, pixels.width, pixels.height);
  } finally {
    bitmap.close();
  }
}

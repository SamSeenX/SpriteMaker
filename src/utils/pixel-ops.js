import { compositeFramePixels } from './composite.js';

export function getMirroredCoords(x, y, width, height, mirrorX, mirrorY) {
  const coords = [{ x, y }];
  if (mirrorX) coords.push({ x: width - 1 - x, y });
  if (mirrorY) coords.push({ x, y: height - 1 - y });
  if (mirrorX && mirrorY) coords.push({ x: width - 1 - x, y: height - 1 - y });
  return coords;
}

export function setPixel(pixels, width, height, x, y, color) {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  const idx = y * width + x;
  if (pixels[idx] === color) return false;
  pixels[idx] = color;
  return true;
}

export function floodFill(pixels, width, height, startX, startY, targetColor) {
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) return false;
  const startIdx = startY * width + startX;
  const original = pixels[startIdx] || '';
  if (original === targetColor) return false;

  const stack = [[startX, startY]];
  let changed = false;

  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const idx = y * width + x;
    if ((pixels[idx] || '') !== original) continue;
    pixels[idx] = targetColor;
    changed = true;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return changed;
}

export function shiftPixels(pixels, width, height, dx, dy) {
  const next = new Array(width * height).fill('');
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = pixels[y * width + x];
      if (!col) continue;
      const nx = (x + dx + width) % width;
      const ny = (y + dy + height) % height;
      next[ny * width + nx] = col;
    }
  }
  return next;
}

export function hexWithAlpha(hex, alphaPct = 100) {
  const pct = Math.max(0, Math.min(100, Number(alphaPct) ?? 100));
  if (pct >= 100) return hex;
  const clean = String(hex || '#000000').replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.round((pct / 100) * 1000) / 1000;
  return `rgba(${r},${g},${b},${a})`;
}

export function extractPalette(frames, maxColors = 16) {
  const counts = new Map();
  frames.forEach((f) => {
    const groups = Array.isArray(f.layers) ? f.layers.map((l) => l.pixels) : [f.pixels || []];
    groups.forEach((px) => {
      px.forEach((col) => {
        if (!col || col.startsWith('rgba(')) return;
        const key = col.toLowerCase();
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    });
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxColors)
    .map(([hex]) => hex);
}

export function drawFrameToContext(ctx, frame, width, height, scale = 1, alpha = 1) {
  if (!frame) return;
  const pixels = compositeFramePixels(frame, width, height);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = pixels[y * width + x];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  ctx.restore();
}

import { createEmptyPixels, createLayer, ensureFrameLayers } from '../utils/composite.js';

export { createEmptyPixels, createLayer };

const MAX_SIZE = 128;
const MIN_SIZE = 1;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function clampFrameSize(val) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 16;
  return clamp(n, MIN_SIZE, MAX_SIZE);
}

export function createFrame(width, height, pixels = null, enabled = true, layers = null) {
  const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const frameLayers = Array.isArray(layers) && layers.length > 0
    ? ensureFrameLayers({ layers }, width, height)
    : [createLayer(width, height, 'Layer 1', pixels, true)];
  return { id, enabled: enabled !== false, layers: frameLayers };
}

export function cloneFrames(frames) {
  return frames.map((f) => ({
    id: f.id,
    enabled: f.enabled !== false,
    layers: f.layers.map((l) => ({
      id: l.id,
      name: l.name,
      visible: l.visible !== false,
      pixels: l.pixels.slice()
    }))
  }));
}

export function resizeFramePixels(pixels, oldW, oldH, newW, newH) {
  const next = createEmptyPixels(newW, newH);
  const copyW = Math.min(oldW, newW);
  const copyH = Math.min(oldH, newH);
  for (let y = 0; y < copyH; y++) {
    for (let x = 0; x < copyW; x++) {
      next[y * newW + x] = pixels[y * oldW + x] || '';
    }
  }
  return next;
}

export const DEFAULT_PALETTE = [
  '#e6edf3', '#8b949e', '#1f242c', '#000000',
  '#4f9cf9', '#3fb950', '#f0883e', '#f85149',
  '#f2cc60', '#bc8cff', '#56d4dd', '#ff9bce'
];

export function createStarterFrame(width, height) {
  const pixels = createEmptyPixels(width, height);
  if (width >= 8 && height >= 8) {
    const cx = Math.floor(width / 2);
    const cy = Math.floor(height / 2);
    const put = (x, y, c) => {
      if (x >= 0 && y >= 0 && x < width && y < height) pixels[y * width + x] = c;
    };
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) put(cx + dx, cy + dy, '#4f9cf9');
    }
    put(cx - 1, cy - 1, '#e6edf3');
    put(cx + 1, cy - 1, '#e6edf3');
    put(cx - 1, cy + 1, '#1f242c');
    put(cx, cy + 1, '#1f242c');
    put(cx + 1, cy + 1, '#1f242c');
  }
  return createFrame(width, height, pixels, true);
}

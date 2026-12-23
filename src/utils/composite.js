export function createEmptyPixels(width, height) {
  return new Array(width * height).fill('');
}

export function createLayer(width, height, name = 'Layer 1', pixels = null, visible = true) {
  const id = `l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const data =
    Array.isArray(pixels) && pixels.length === width * height
      ? pixels.slice()
      : createEmptyPixels(width, height);
  return { id, name, visible: visible !== false, pixels: data };
}

export function ensureFrameLayers(frame, width, height) {
  if (Array.isArray(frame?.layers) && frame.layers.length > 0) {
    return frame.layers.map((l, i) =>
      createLayer(width, height, l.name || `Layer ${i + 1}`, l.pixels, l.visible !== false)
    );
  }
  return [createLayer(width, height, 'Layer 1', frame?.pixels, true)];
}

export function getFrameLayer(frame, layerIndex = 0) {
  if (!frame || !Array.isArray(frame.layers) || frame.layers.length === 0) return null;
  const idx = Math.max(0, Math.min(layerIndex, frame.layers.length - 1));
  return frame.layers[idx];
}

function parseColorRgba(col) {
  if (!col) return null;
  if (/^#[0-9a-f]{6}$/i.test(col)) {
    return [
      parseInt(col.slice(1, 3), 16),
      parseInt(col.slice(3, 5), 16),
      parseInt(col.slice(5, 7), 16),
      1
    ];
  }
  const m = String(col).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}

function blendColor(dst, src) {
  if (!src) return dst;
  if (!dst) return src;
  const s = parseColorRgba(src);
  if (!s || s[3] >= 0.999) return src;
  if (s[3] <= 0.001) return dst;
  const d = parseColorRgba(dst);
  if (!d) return src;
  const a = s[3] + d[3] * (1 - s[3]);
  const r = Math.round((s[0] * s[3] + d[0] * d[3] * (1 - s[3])) / a);
  const g = Math.round((s[1] * s[3] + d[1] * d[3] * (1 - s[3])) / a);
  const b = Math.round((s[2] * s[3] + d[2] * d[3] * (1 - s[3])) / a);
  return `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`;
}

export function compositeFramePixels(frame, width, height) {
  if (!frame) return createEmptyPixels(width, height);
  if (!Array.isArray(frame.layers) || frame.layers.length === 0) {
    return Array.isArray(frame.pixels) ? frame.pixels : createEmptyPixels(width, height);
  }
  const visible = frame.layers.filter((l) => l.visible !== false);
  if (visible.length === 0) return createEmptyPixels(width, height);
  if (visible.length === 1) return visible[0].pixels;

  const out = createEmptyPixels(width, height);
  const len = width * height;
  for (const layer of visible) {
    const px = layer.pixels;
    for (let i = 0; i < len; i++) {
      if (!px[i]) continue;
      out[i] = out[i] ? blendColor(out[i], px[i]) : px[i];
    }
  }
  return out;
}

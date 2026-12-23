import { createEmptyPixels, createFrame } from '../core/state-helpers.js';
import { drawFrameToContext } from './pixel-ops.js';
import { computeOptimalGrid, resolveExportLayout } from './sheet-layout.js';

function triggerDownload(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

export function exportFramePng(frame, width, height, scale = 1, name = 'sprite-frame.png') {
  const s = Math.max(1, Math.round(Number(scale) || 1));
  const canvas = document.createElement('canvas');
  canvas.width = width * s;
  canvas.height = height * s;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFrameToContext(ctx, frame, width, height, s, 1);
  triggerDownload(canvas.toDataURL('image/png'), name);
}

export function exportSpriteSheetPng(frames, width, height, savedLayout = null, opts = {}) {
  const mode = opts.mode || (savedLayout ? 'original' : 'optimal');
  const scale = Math.max(1, Math.round(Number(opts.scale) || 1));
  let layout;
  if (mode === 'strip') {
    layout = {
      cols: frames.length, rows: 1, offsetX: 0, offsetY: 0, spacingX: 0, spacingY: 0,
      sheetW: width * frames.length, sheetH: height, isOriginal: false
    };
  } else if (mode === 'optimal') {
    layout = { ...computeOptimalGrid(frames.length, width, height), isOriginal: false };
  } else {
    layout = resolveExportLayout(frames.length, width, height, savedLayout);
  }

  const canvas = document.createElement('canvas');
  canvas.width = layout.sheetW * scale;
  canvas.height = layout.sheetH * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  frames.forEach((frame, i) => {
    const col = i % layout.cols;
    const row = Math.floor(i / layout.cols);
    const x = (layout.offsetX + col * (width + layout.spacingX)) * scale;
    const y = (layout.offsetY + row * (height + layout.spacingY)) * scale;
    ctx.save();
    ctx.translate(x, y);
    drawFrameToContext(ctx, frame, width, height, scale, 1);
    ctx.restore();
  });

  const name = opts.name || `spritesheet-${width}x${height}-${scale}x.png`;
  triggerDownload(canvas.toDataURL('image/png'), name);
  return { ...layout, scale };
}

export function exportProjectJson(state) {
  const data = {
    app: 'SpriteMaker',
    version: 1,
    width: state.width,
    height: state.height,
    fps: state.fps,
    playMode: state.playMode,
    palette: state.palette,
    sheetLayout: state.sheetLayout,
    frames: state.frames
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `spritemaker-${state.width}x${state.height}.json`);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function rgbaToColor(r, g, b, a) {
  if (a === 0) return '';
  if (a === 255) {
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  return `rgba(${r},${g},${b},${Math.round((a / 255) * 1000) / 1000})`;
}

export function toHex6(color) {
  if (!color) return '#000000';
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
  const match = String(color).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return '#000000';
  const toHex = (n) => Number(n).toString(16).padStart(2, '0');
  return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
}

export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => resolve(img);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function computeSliceGrid(imgW, imgH, opts) {
  const fw = Math.max(1, Math.round(Number(opts.frameW) || 16));
  const fh = Math.max(1, Math.round(Number(opts.frameH) || 16));
  const ox = Math.max(0, Math.round(Number(opts.offsetX) || 0));
  const oy = Math.max(0, Math.round(Number(opts.offsetY) || 0));
  const sx = Math.max(0, Math.round(Number(opts.spacingX) || 0));
  const sy = Math.max(0, Math.round(Number(opts.spacingY) || 0));
  const cols = Math.max(1, Math.floor((imgW - ox + sx) / (fw + sx)));
  const rows = Math.max(1, Math.floor((imgH - oy + sy) / (fh + sy)));
  return { fw, fh, ox, oy, sx, sy, cols, rows };
}

export function sliceLoadedImage(img, opts) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const { fw, fh, ox, oy, sx, sy, cols, rows } = computeSliceGrid(imgW, imgH, opts);

  const canvas = document.createElement('canvas');
  canvas.width = imgW;
  canvas.height = imgH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);

  const frames = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const rx = ox + col * (fw + sx);
      const ry = oy + row * (fh + sy);
      if (rx + fw > imgW || ry + fh > imgH) continue;
      const data = ctx.getImageData(rx, ry, fw, fh).data;
      const pixels = createEmptyPixels(fw, fh);
      for (let i = 0; i < fw * fh; i++) {
        const a = data[i * 4 + 3];
        if (a === 0) continue;
        pixels[i] = rgbaToColor(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], a);
      }
      frames.push(createFrame(fw, fh, pixels));
    }
  }
  const layout = { cols, rows, offsetX: ox, offsetY: oy, spacingX: sx, spacingY: sy, frameW: fw, frameH: fh, sheetW: imgW, sheetH: imgH };
  return { frames, width: fw, height: fh, layout };
}

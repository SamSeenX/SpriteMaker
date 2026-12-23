import { toHex6 } from './sheet-io.js';
import { compositeFramePixels } from './composite.js';

function pushStr(out, str) {
  for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i));
}

function pushU16(out, v) {
  out.push(v & 0xff, (v >> 8) & 0xff);
}

function hexToRgb(col) {
  const h = toHex6(col).slice(1);
  return [
    parseInt(h.slice(0, 2), 16) || 0,
    parseInt(h.slice(2, 4), 16) || 0,
    parseInt(h.slice(4, 6), 16) || 0
  ];
}

function encodeUncompressedLzw(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const codeSize = minCodeSize + 1;
  const bits = [];
  const writeBits = (val, n) => {
    for (let i = 0; i < n; i++) bits.push((val >> i) & 1);
  };

  writeBits(clearCode, codeSize);
  for (let i = 0; i < indices.length; i++) {
    writeBits(indices[i], codeSize);
    if (i > 0 && i % 4090 === 0) writeBits(clearCode, codeSize);
  }
  writeBits(endCode, codeSize);

  const bytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8 && i + j < bits.length; j++) b |= bits[i + j] << j;
    bytes.push(b);
  }
  return bytes;
}

export function exportAnimatedGif(frames, width, height, fps = 8, scale = 2, name = 'sprite-animation.gif') {
  const s = Math.max(1, Math.min(8, Math.round(Number(scale) || 1)));
  const w = width * s;
  const h = height * s;
  const delayCs = Math.max(2, Math.round(100 / Math.max(1, fps)));

  // Build global palette (index 0 = transparent)
  const paletteMap = new Map();
  const rgbList = [[0, 0, 0]];
  for (const frame of frames) {
    const px = compositeFramePixels(frame, width, height);
    for (const col of px) {
      if (!col) continue;
      const key = toHex6(col);
      if (!paletteMap.has(key) && rgbList.length < 256) {
        paletteMap.set(key, rgbList.length);
        rgbList.push(hexToRgb(key));
      }
    }
  }

  let colorBits = 1;
  while ((1 << colorBits) < rgbList.length && colorBits < 8) colorBits++;
  const tableSize = 1 << colorBits;
  const out = [];

  // Header + Logical Screen Descriptor
  pushStr(out, 'GIF89a');
  pushU16(out, w);
  pushU16(out, h);
  out.push(0x80 | ((colorBits - 1) << 4) | (colorBits - 1), 0, 0);

  // Global Color Table
  for (let i = 0; i < tableSize; i++) {
    const rgb = rgbList[i] || [0, 0, 0];
    out.push(rgb[0], rgb[1], rgb[2]);
  }

  // NETSCAPE2.0 loop forever extension
  out.push(0x21, 0xff, 11);
  pushStr(out, 'NETSCAPE2.0');
  out.push(3, 1, 0, 0, 0);

  const minCodeSize = Math.max(2, colorBits);
  frames.forEach((frame) => {
    // Graphic Control Extension (dispose to background, transparent index 0)
    out.push(0x21, 0xf9, 4, 0x09);
    pushU16(out, delayCs);
    out.push(0, 0);

    // Image Descriptor
    out.push(0x2c);
    pushU16(out, 0);
    pushU16(out, 0);
    pushU16(out, w);
    pushU16(out, h);
    out.push(0);

    const px = compositeFramePixels(frame, width, height);
    const indices = new Uint8Array(w * h);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const col = px[y * width + x];
        const idx = col ? (paletteMap.get(toHex6(col)) || 0) : 0;
        for (let sy = 0; sy < s; sy++) {
          const rowOff = (y * s + sy) * w + x * s;
          for (let sx = 0; sx < s; sx++) indices[rowOff + sx] = idx;
        }
      }
    }

    const lzw = encodeUncompressedLzw(indices, minCodeSize);
    out.push(minCodeSize);
    for (let i = 0; i < lzw.length; i += 255) {
      const chunk = lzw.slice(i, i + 255);
      out.push(chunk.length, ...chunk);
    }
    out.push(0);
  });

  out.push(0x3b);
  const blob = new Blob([new Uint8Array(out)], { type: 'image/gif' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

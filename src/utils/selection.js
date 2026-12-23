export function createBoxMask(width, height, x0, y0, x1, y1) {
  const mask = new Uint8Array(width * height);
  const minX = Math.max(0, Math.min(x0, x1));
  const maxX = Math.min(width - 1, Math.max(x0, x1));
  const minY = Math.max(0, Math.min(y0, y1));
  const maxY = Math.min(height - 1, Math.max(y0, y1));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      mask[y * width + x] = 1;
    }
  }
  return mask;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function createLassoMask(width, height, points) {
  const mask = new Uint8Array(width * height);
  if (!Array.isArray(points) || points.length < 3) return mask;
  const poly = points.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pointInPolygon(x + 0.5, y + 0.5, poly)) {
        mask[y * width + x] = 1;
      }
    }
  }
  // Always include stroked border pixels so small lassos never feel empty
  for (const p of points) {
    if (p.x >= 0 && p.y >= 0 && p.x < width && p.y < height) {
      mask[p.y * width + p.x] = 1;
    }
  }
  return mask;
}

export function hasSelection(mask) {
  if (!mask) return false;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) return true;
  }
  return false;
}

export function copySelection(pixels, mask, width, height) {
  const useMask = hasSelection(mask);
  const cells = [];
  let minX = width;
  let minY = height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (useMask && !mask[idx]) continue;
      if (!pixels[idx]) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      cells.push({ x, y, color: pixels[idx] });
    }
  }
  if (cells.length === 0) return null;
  return {
    originX: minX,
    originY: minY,
    cells: cells.map((c) => ({ dx: c.x - minX, dy: c.y - minY, color: c.color }))
  };
}

export function clearSelectionPixels(pixels, mask) {
  const next = pixels.slice();
  if (!hasSelection(mask)) return next;
  for (let i = 0; i < next.length; i++) {
    if (mask[i]) next[i] = '';
  }
  return next;
}

export function pasteClipboard(pixels, clip, width, height, originX = null, originY = null) {
  if (!clip || !Array.isArray(clip.cells) || clip.cells.length === 0) {
    return { pixels: pixels.slice(), mask: null };
  }
  const ox = originX === null ? clip.originX : originX;
  const oy = originY === null ? clip.originY : originY;
  const next = pixels.slice();
  const mask = new Uint8Array(width * height);
  for (const c of clip.cells) {
    const x = ox + c.dx;
    const y = oy + c.dy;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const idx = y * width + x;
    next[idx] = c.color;
    mask[idx] = 1;
  }
  return { pixels: next, mask };
}

export function movePixelsByOffset(basePixels, baseMask, width, height, dx, dy) {
  const useMask = hasSelection(baseMask);
  const nextPixels = useMask ? clearSelectionPixels(basePixels, baseMask) : new Array(width * height).fill('');
  const nextMask = useMask ? new Uint8Array(width * height) : null;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (useMask && !baseMask[idx]) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (useMask) nextMask[nIdx] = 1;
      if (basePixels[idx]) nextPixels[nIdx] = basePixels[idx];
    }
  }
  return { pixels: nextPixels, mask: nextMask };
}

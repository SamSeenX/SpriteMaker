export function getLinePixels(x0, y0, x1, y1) {
  const pts = [];
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pts.push({ x: cx, y: cy });
    if (cx === x1 && cy === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

export function getRectPixels(x0, y0, x1, y1) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const pts = [];
  for (let x = minX; x <= maxX; x++) {
    pts.push({ x, y: minY });
    if (maxY !== minY) pts.push({ x, y: maxY });
  }
  for (let y = minY + 1; y < maxY; y++) {
    pts.push({ x: minX, y });
    if (maxX !== minX) pts.push({ x: maxX, y });
  }
  return pts;
}

export function getCirclePixels(x0, y0, x1, y1) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;
  const cx = minX + rx;
  const cy = minY + ry;
  if (rx < 0.5 && ry < 0.5) return [{ x: x0, y: y0 }];

  const seen = new Set();
  const pts = [];
  const steps = Math.max(16, Math.ceil(2 * Math.PI * Math.max(rx, ry) * 2));
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(t) * rx);
    const y = Math.round(cy + Math.sin(t) * ry);
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      pts.push({ x, y });
    }
  }
  return pts;
}

export function flipFramePixels(pixels, width, height, axis = 'x') {
  const next = new Array(width * height).fill('');
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = pixels[y * width + x];
      if (!col) continue;
      const nx = axis === 'x' ? width - 1 - x : x;
      const ny = axis === 'y' ? height - 1 - y : y;
      next[ny * width + nx] = col;
    }
  }
  return next;
}

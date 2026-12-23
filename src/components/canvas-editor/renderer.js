import { drawFrameToContext } from '../../utils/pixel-ops.js';

export function renderEditorCanvas(canvas, state) {
  const { width, height, zoom, showGrid, onionSkin, frames, activeFrameIndex } = state;
  const displayW = width * zoom;
  const displayH = height * zoom;

  if (canvas.width !== displayW || canvas.height !== displayH) {
    canvas.width = displayW;
    canvas.height = displayH;
  }

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, displayW, displayH);

  // Dual-frame onion skin (previous + next)
  if (onionSkin && frames.length > 1) {
    const prevIdx = (activeFrameIndex - 1 + frames.length) % frames.length;
    drawFrameToContext(ctx, frames[prevIdx], width, height, zoom, 0.26);
    if (frames.length > 2) {
      const nextIdx = (activeFrameIndex + 1) % frames.length;
      drawFrameToContext(ctx, frames[nextIdx], width, height, zoom, 0.14);
    }
  }

  // Active frame
  drawFrameToContext(ctx, frames[activeFrameIndex], width, height, zoom, 1);

  // Optional pixel grid
  if (showGrid && zoom >= 4) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < width; x++) {
      const px = x * zoom + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, displayH);
    }
    for (let y = 1; y < height; y++) {
      const py = y * zoom + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(displayW, py);
    }
    ctx.stroke();
  }
}

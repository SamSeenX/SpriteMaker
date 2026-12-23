import { drawFrameToContext } from '../../utils/pixel-ops.js';
import { hasSelection } from '../../utils/selection.js';

function drawSelectionOutline(ctx, mask, width, height, zoom) {
  if (!hasSelection(mask)) return;
  ctx.save();
  ctx.strokeStyle = '#4f9cf9';
  ctx.lineWidth = Math.max(1, Math.min(2, zoom * 0.1));
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      const px = x * zoom;
      const py = y * zoom;
      if (y === 0 || !mask[(y - 1) * width + x]) {
        ctx.moveTo(px, py + 0.5);
        ctx.lineTo(px + zoom, py + 0.5);
      }
      if (y === height - 1 || !mask[(y + 1) * width + x]) {
        ctx.moveTo(px, py + zoom - 0.5);
        ctx.lineTo(px + zoom, py + zoom - 0.5);
      }
      if (x === 0 || !mask[y * width + (x - 1)]) {
        ctx.moveTo(px + 0.5, py);
        ctx.lineTo(px + 0.5, py + zoom);
      }
      if (x === width - 1 || !mask[y * width + (x + 1)]) {
        ctx.moveTo(px + zoom - 0.5, py);
        ctx.lineTo(px + zoom - 0.5, py + zoom);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawLassoPreview(ctx, points, zoom) {
  if (!Array.isArray(points) || points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#e6edf3';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo((points[0].x + 0.5) * zoom, (points[0].y + 0.5) * zoom);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo((points[i].x + 0.5) * zoom, (points[i].y + 0.5) * zoom);
  }
  ctx.stroke();
  ctx.restore();
}

export function renderEditorCanvas(canvas, state, lassoPoints = null) {
  const { width, height, zoom, showGrid, onionSkin, frames, activeFrameIndex, selection } = state;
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

  // Active frame (all visible layers composited)
  drawFrameToContext(ctx, frames[activeFrameIndex], width, height, zoom, 1);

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

  if (selection) drawSelectionOutline(ctx, selection, width, height, zoom);
  if (lassoPoints) drawLassoPreview(ctx, lassoPoints, zoom);
}

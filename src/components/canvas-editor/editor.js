import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { clamp } from '../../core/state-helpers.js';
import { floodFill, getMirroredCoords, hexWithAlpha, setPixel } from '../../utils/pixel-ops.js';
import { getCirclePixels, getLinePixels, getRectPixels } from '../../utils/shape-ops.js';
import { toHex6 } from '../../utils/sheet-io.js';
import { renderEditorCanvas } from './renderer.js';

const SHAPE_TOOLS = { line: getLinePixels, rect: getRectPixels, circle: getCirclePixels };

export function createCanvasEditor() {
  const el = document.createElement('main');
  el.className = 'stage';
  el.innerHTML = `
    <div class="stage__scroll">
      <div class="canvas-frame checkerboard">
        <canvas id="editor-canvas" class="pixel-canvas"></canvas>
      </div>
    </div>
    <div class="stage__status mono">
      <div class="status-left">
        <span id="status-coords">0, 0</span>
        <span id="status-size">16x16</span>
      </div>
      <span class="status-hints">, / .: Frame | Space: Play | Arrows: Nudge | R-click: Erase</span>
      <div class="zoom-controls">
        <button type="button" class="btn btn--xs" id="zoom-out" aria-label="Zoom out">-</button>
        <span id="status-zoom">16x</span>
        <button type="button" class="btn btn--xs" id="zoom-in" aria-label="Zoom in">+</button>
      </div>
    </div>
  `;

  const canvas = el.querySelector('#editor-canvas');
  const coordsEl = el.querySelector('#status-coords');
  const sizeEl = el.querySelector('#status-size');
  const zoomEl = el.querySelector('#status-zoom');

  let isDrawing = false;
  let strokeDirty = false;
  let historyPushed = false;
  let dragStart = null;
  let basePixels = null;

  const paint = () => {
    const s = store.get();
    renderEditorCanvas(canvas, s);
    sizeEl.textContent = `${s.width}x${s.height}`;
    zoomEl.textContent = `${s.zoom}x`;
  };

  const getPixelPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const s = store.get();
    return {
      x: Math.floor(((e.clientX - rect.left) / rect.width) * s.width),
      y: Math.floor(((e.clientY - rect.top) / rect.height) * s.height)
    };
  };

  const stampPoints = (frame, s, pts, color) => {
    let changed = false;
    pts.forEach((pt) => {
      getMirroredCoords(pt.x, pt.y, s.width, s.height, s.mirrorX, s.mirrorY).forEach((m) => {
        if (setPixel(frame.pixels, s.width, s.height, m.x, m.y, color)) changed = true;
      });
    });
    return changed;
  };

  const applyTool = (x, y, forceErase = false) => {
    const s = store.get();
    const frame = store.getActiveFrame();
    if (!frame || x < 0 || y < 0 || x >= s.width || y >= s.height) return;

    const activeTool = forceErase ? 'eraser' : s.tool;
    if (activeTool === 'picker') {
      const picked = frame.pixels[y * s.width + x];
      if (picked) store.patch({ color: toHex6(picked), tool: 'pencil' }, 'ui:change');
      return;
    }

    if (!historyPushed) {
      store.pushHistory();
      historyPushed = true;
    }

    const brushColor = hexWithAlpha(s.color, s.brushAlpha);
    let changed = false;

    if (SHAPE_TOOLS[activeTool] && dragStart && basePixels) {
      frame.pixels = basePixels.slice();
      const shapePts = SHAPE_TOOLS[activeTool](dragStart.x, dragStart.y, x, y);
      stampPoints(frame, s, shapePts, brushColor);
      changed = true;
    } else if (activeTool === 'fill') {
      changed = floodFill(frame.pixels, s.width, s.height, x, y, brushColor);
    } else {
      const color = activeTool === 'eraser' ? '' : brushColor;
      changed = stampPoints(frame, s, [{ x, y }], color);
    }

    if (changed) {
      strokeDirty = true;
      paint();
      bus.emit('pixels:live', s);
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    canvas.setPointerCapture(e.pointerId);
    const s = store.get();
    const frame = store.getActiveFrame();
    const pos = getPixelPos(e);
    isDrawing = true;
    strokeDirty = false;
    historyPushed = false;
    dragStart = pos;
    basePixels = SHAPE_TOOLS[s.tool] && frame ? frame.pixels.slice() : null;
    applyTool(pos.x, pos.y, e.button === 2);
  });

  canvas.addEventListener('pointermove', (e) => {
    const pos = getPixelPos(e);
    const s = store.get();
    coordsEl.textContent = `${clamp(pos.x, 0, s.width - 1)}, ${clamp(pos.y, 0, s.height - 1)}`;
    if (!isDrawing || s.tool === 'fill' || s.tool === 'picker') return;
    applyTool(clamp(pos.x, 0, s.width - 1), clamp(pos.y, 0, s.height - 1), e.buttons === 2);
  });

  const endStroke = () => {
    if (!isDrawing) return;
    isDrawing = false;
    historyPushed = false;
    dragStart = null;
    basePixels = null;
    if (strokeDirty) {
      strokeDirty = false;
      store.emitChange('frames:change');
    }
  };

  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  el.querySelector('#zoom-in').addEventListener('click', () => store.patch({ zoom: clamp(store.get().zoom + 4, 4, 40) }, 'ui:change'));
  el.querySelector('#zoom-out').addEventListener('click', () => store.patch({ zoom: clamp(store.get().zoom - 4, 4, 40) }, 'ui:change'));

  bus.on('state:change', paint);
  paint();
  return el;
}

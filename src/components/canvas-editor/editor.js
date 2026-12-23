import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { clamp } from '../../core/state-helpers.js';
import { compositeFramePixels } from '../../utils/composite.js';
import { floodFill, getMirroredCoords, hexWithAlpha, setPixel } from '../../utils/pixel-ops.js';
import { getCirclePixels, getLinePixels, getRectPixels } from '../../utils/shape-ops.js';
import { createBoxMask, createLassoMask, movePixelsByOffset } from '../../utils/selection.js';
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
      <span class="status-hints">M: Box | Q: Lasso | V: Move | , / .: Frame | Space: Play</span>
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
  let baseMask = null;
  let lassoPoints = null;

  const paint = () => {
    const s = store.get();
    renderEditorCanvas(canvas, s, lassoPoints);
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

  const stampPoints = (pixels, s, pts, color) => {
    let changed = false;
    pts.forEach((pt) => {
      getMirroredCoords(pt.x, pt.y, s.width, s.height, s.mirrorX, s.mirrorY).forEach((m) => {
        if (setPixel(pixels, s.width, s.height, m.x, m.y, color)) changed = true;
      });
    });
    return changed;
  };

  const applyTool = (x, y, forceErase = false) => {
    const s = store.get();
    const frame = store.getActiveFrame();
    const layer = store.getActiveLayer();
    if (!frame || !layer || x < 0 || y < 0 || x >= s.width || y >= s.height) return;

    const tool = forceErase ? 'eraser' : s.tool;
    if (tool === 'picker') {
      const comp = compositeFramePixels(frame, s.width, s.height);
      const picked = comp[y * s.width + x];
      if (picked) store.patch({ color: toHex6(picked), tool: 'pencil' }, 'ui:change');
      return;
    }

    if (tool === 'box-select' && dragStart) {
      s.selection = createBoxMask(s.width, s.height, dragStart.x, dragStart.y, x, y);
      paint();
      return;
    }

    if (tool === 'lasso' && lassoPoints) {
      const last = lassoPoints[lassoPoints.length - 1];
      if (!last || last.x !== x || last.y !== y) {
        lassoPoints.push({ x, y });
        paint();
      }
      return;
    }

    if (!historyPushed) {
      const labels = {
        pencil: 'Draw', eraser: 'Erase', fill: 'Fill',
        line: 'Line', rect: 'Rectangle', circle: 'Circle', move: 'Move'
      };
      store.pushHistory(labels[tool] || 'Edit');
      historyPushed = true;
    }

    if (tool === 'move' && dragStart && basePixels) {
      const res = movePixelsByOffset(basePixels, baseMask, s.width, s.height, x - dragStart.x, y - dragStart.y);
      layer.pixels = res.pixels;
      s.selection = res.mask;
      strokeDirty = true;
      paint();
      bus.emit('pixels:live', s);
      return;
    }

    const brushColor = hexWithAlpha(s.color, s.brushAlpha);
    let changed = false;
    if (SHAPE_TOOLS[tool] && dragStart && basePixels) {
      layer.pixels = basePixels.slice();
      stampPoints(layer.pixels, s, SHAPE_TOOLS[tool](dragStart.x, dragStart.y, x, y), brushColor);
      changed = true;
    } else if (tool === 'fill') {
      changed = floodFill(layer.pixels, s.width, s.height, x, y, brushColor);
    } else {
      changed = stampPoints(layer.pixels, s, [{ x, y }], tool === 'eraser' ? '' : brushColor);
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
    const layer = store.getActiveLayer();
    const pos = getPixelPos(e);
    isDrawing = true;
    strokeDirty = false;
    historyPushed = false;
    dragStart = pos;
    basePixels = (SHAPE_TOOLS[s.tool] || s.tool === 'move') && layer ? layer.pixels.slice() : null;
    baseMask = s.tool === 'move' && s.selection ? s.selection.slice() : null;
    lassoPoints = s.tool === 'lasso' ? [pos] : null;
    applyTool(clamp(pos.x, 0, s.width - 1), clamp(pos.y, 0, s.height - 1), e.button === 2);
  });

  canvas.addEventListener('pointermove', (e) => {
    const pos = getPixelPos(e);
    const s = store.get();
    const cx = clamp(pos.x, 0, s.width - 1);
    const cy = clamp(pos.y, 0, s.height - 1);
    coordsEl.textContent = `${cx}, ${cy}`;
    if (!isDrawing || s.tool === 'fill' || s.tool === 'picker') return;
    applyTool(cx, cy, e.buttons === 2);
  });

  const endStroke = () => {
    if (!isDrawing) return;
    const s = store.get();
    if (lassoPoints && lassoPoints.length >= 2) {
      s.selection = createLassoMask(s.width, s.height, lassoPoints);
      lassoPoints = null;
      paint();
    }
    isDrawing = false;
    historyPushed = false;
    dragStart = null;
    basePixels = null;
    baseMask = null;
    lassoPoints = null;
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

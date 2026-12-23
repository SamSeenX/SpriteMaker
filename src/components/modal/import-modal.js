import { bus } from '../../core/event-bus.js';
import { clamp, clampFrameSize } from '../../core/state-helpers.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { detectSpriteSheet } from '../../utils/sheet-detect.js';
import { computeSliceGrid, loadImageFile, sliceLoadedImage } from '../../utils/sheet-io.js';

function drawSlicePreview(canvas, img, opts) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const scale = Math.max(1, Math.min(4, Math.floor(380 / Math.max(imgW, imgH)) || 1));
  canvas.width = imgW * scale;
  canvas.height = imgH * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const g = computeSliceGrid(imgW, imgH, opts);
  ctx.strokeStyle = '#4f9cf9';
  ctx.lineWidth = 1;
  for (let row = 0; row < g.rows; row++) {
    for (let col = 0; col < g.cols; col++) {
      const x = (g.ox + col * (g.fw + g.sx)) * scale + 0.5;
      const y = (g.oy + row * (g.fh + g.sy)) * scale + 0.5;
      ctx.strokeRect(x, y, g.fw * scale - 1, g.fh * scale - 1);
    }
  }
  return g;
}

export function openImportSheetModal({ defaultW, defaultH, defaultFps, initialFile = null, onImport }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="modal-card modal-card--wide">
      <h3 class="modal-title">Import Sprite Sheet</h3>
      <input type="file" id="imp-file" accept="image/*" class="input-file" />
      <div class="import-preview checkerboard">
        <canvas id="imp-canvas" class="pixel-canvas"></canvas>
        <span id="imp-empty" class="muted-label">Choose an image to auto-detect frame grid</span>
      </div>
      <div class="import-status" id="imp-status">No image selected</div>
      <div class="import-grid">
        <label class="imp-field"><span>Frame W</span><input type="number" class="input mono" id="imp-w" min="1" max="128" value="${escapeHtml(defaultW)}" /></label>
        <label class="imp-field"><span>Frame H</span><input type="number" class="input mono" id="imp-h" min="1" max="128" value="${escapeHtml(defaultH)}" /></label>
        <label class="imp-field"><span>Cols</span><input type="number" class="input mono" id="imp-cols" min="1" max="64" value="1" /></label>
        <label class="imp-field"><span>Rows</span><input type="number" class="input mono" id="imp-rows" min="1" max="32" value="1" /></label>
        <label class="imp-field"><span>Offset X</span><input type="number" class="input mono" id="imp-ox" min="0" max="256" value="0" /></label>
        <label class="imp-field"><span>Offset Y</span><input type="number" class="input mono" id="imp-oy" min="0" max="256" value="0" /></label>
        <label class="imp-field"><span>Gap X</span><input type="number" class="input mono" id="imp-sx" min="0" max="128" value="0" /></label>
        <label class="imp-field"><span>Gap Y</span><input type="number" class="input mono" id="imp-sy" min="0" max="128" value="0" /></label>
        <label class="imp-field"><span>FPS</span><input type="number" class="input mono" id="imp-fps" min="1" max="24" value="${escapeHtml(defaultFps)}" /></label>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" id="imp-detect" disabled>Re-detect</button>
        <button type="button" class="btn" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn--accent" id="imp-confirm" disabled>Slice &amp; Load</button>
      </div>
    </div>
  `;

  const q = (id) => overlay.querySelector(id);
  const canvas = q('#imp-canvas');
  const emptyEl = q('#imp-empty');
  const statusEl = q('#imp-status');
  const detectBtn = q('#imp-detect');
  const confirmBtn = q('#imp-confirm');
  const inputs = {
    w: q('#imp-w'), h: q('#imp-h'), cols: q('#imp-cols'), rows: q('#imp-rows'),
    ox: q('#imp-ox'), oy: q('#imp-oy'), sx: q('#imp-sx'), sy: q('#imp-sy'), fps: q('#imp-fps')
  };

  let loadedImg = null;
  const readOpts = () => ({
    frameW: clampFrameSize(inputs.w.value),
    frameH: clampFrameSize(inputs.h.value),
    offsetX: Number(inputs.ox.value) || 0,
    offsetY: Number(inputs.oy.value) || 0,
    spacingX: Number(inputs.sx.value) || 0,
    spacingY: Number(inputs.sy.value) || 0
  });

  const refreshPreview = (syncColsRows = true) => {
    if (!loadedImg) return;
    const g = drawSlicePreview(canvas, loadedImg, readOpts());
    if (syncColsRows) {
      inputs.cols.value = g.cols;
      inputs.rows.value = g.rows;
    }
    statusEl.textContent = `${loadedImg.width}x${loadedImg.height}px, ${g.cols}x${g.rows} grid (${g.cols * g.rows} frames at ${g.fw}x${g.fh})`;
  };

  const runDetect = () => {
    if (!loadedImg) return;
    const d = detectSpriteSheet(loadedImg);
    inputs.w.value = d.frameW;
    inputs.h.value = d.frameH;
    inputs.cols.value = d.cols;
    inputs.rows.value = d.rows;
    inputs.ox.value = d.offsetX;
    inputs.oy.value = d.offsetY;
    inputs.sx.value = d.spacingX;
    inputs.sy.value = d.spacingY;
    inputs.fps.value = d.fps;
    drawSlicePreview(canvas, loadedImg, {
      frameW: d.frameW, frameH: d.frameH, offsetX: d.offsetX,
      offsetY: d.offsetY, spacingX: d.spacingX, spacingY: d.spacingY
    });
    statusEl.textContent = d.reason;
  };

  const loadSelectedFile = async (file) => {
    if (!file) return;
    try {
      loadedImg = await loadImageFile(file);
      emptyEl.hidden = true;
      detectBtn.disabled = false;
      confirmBtn.disabled = false;
      runDetect();
    } catch (err) {
      bus.emit('toast', { message: err.message, type: 'error' });
    }
  };

  q('#imp-file').addEventListener('change', (e) => {
    loadSelectedFile(e.target.files?.[0]);
  });

  if (initialFile) {
    loadSelectedFile(initialFile);
  }

  ['w', 'h', 'ox', 'oy', 'sx', 'sy'].forEach((k) => {
    inputs[k].addEventListener('input', () => refreshPreview(true));
  });

  const applyFromColsRows = () => {
    if (!loadedImg) return;
    const cols = Math.max(1, Number(inputs.cols.value) || 1);
    const rows = Math.max(1, Number(inputs.rows.value) || 1);
    const ox = Math.max(0, Number(inputs.ox.value) || 0);
    const oy = Math.max(0, Number(inputs.oy.value) || 0);
    const sx = Math.max(0, Number(inputs.sx.value) || 0);
    const sy = Math.max(0, Number(inputs.sy.value) || 0);
    inputs.w.value = clampFrameSize(Math.floor((loadedImg.width - ox - sx * (cols - 1)) / cols));
    inputs.h.value = clampFrameSize(Math.floor((loadedImg.height - oy - sy * (rows - 1)) / rows));
    refreshPreview(false);
  };
  inputs.cols.addEventListener('input', applyFromColsRows);
  inputs.rows.addEventListener('input', applyFromColsRows);

  detectBtn.addEventListener('click', runDetect);
  const close = () => overlay.remove();

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('button')?.dataset?.action === 'cancel') {
      close();
    }
  });

  confirmBtn.addEventListener('click', () => {
    if (!loadedImg) return;
    const result = sliceLoadedImage(loadedImg, readOpts());
    const fps = clamp(Number(inputs.fps.value) || defaultFps, 1, 24);
    close();
    onImport({ ...result, fps });
  });

  document.body.appendChild(overlay);
}

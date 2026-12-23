import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { createFrame } from '../../core/state-helpers.js';
import { exportAnimatedGif } from '../../utils/gif-export.js';
import { computeOptimalGrid, resolveExportLayout } from '../../utils/sheet-layout.js';
import { exportProjectJson, exportSpriteSheetPng } from '../../utils/sheet-io.js';

function downloadAtlasJson(state, mode, scale) {
  let layout;
  if (mode === 'strip') {
    layout = { cols: state.frames.length, rows: 1, offsetX: 0, offsetY: 0, spacingX: 0, spacingY: 0, sheetW: state.width * state.frames.length, sheetH: state.height };
  } else if (mode === 'optimal') {
    layout = computeOptimalGrid(state.frames.length, state.width, state.height);
  } else {
    layout = resolveExportLayout(state.frames.length, state.width, state.height, state.sheetLayout);
  }
  const atlas = {
    meta: { app: 'SpriteMaker', fps: state.fps, scale, size: { w: layout.sheetW * scale, h: layout.sheetH * scale } },
    frames: state.frames.map((_, i) => ({
      index: i,
      x: (layout.offsetX + (i % layout.cols) * (state.width + layout.spacingX)) * scale,
      y: (layout.offsetY + Math.floor(i / layout.cols) * (state.height + layout.spacingY)) * scale,
      w: state.width * scale,
      h: state.height * scale
    }))
  };
  const blob = new Blob([JSON.stringify(atlas, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spritesheet-${state.width}x${state.height}.atlas.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function openExportSheetModal() {
  const s = store.get();
  const hasOriginal = Boolean(s.sheetLayout && s.sheetLayout.frameW === s.width && s.sheetLayout.frameH === s.height);
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="modal-card">
      <h3 class="modal-title">Export Sprite Sheet</h3>
      <div class="modal-fields">
        <label class="imp-field">
          <span>Layout</span>
          <select id="exp-mode" class="select">
            ${hasOriginal ? `<option value="original">Original Layout (${s.sheetLayout.cols}x${s.sheetLayout.rows})</option>` : ''}
            <option value="optimal" ${hasOriginal ? '' : 'selected'}>Optimal Grid (auto)</option>
            <option value="strip">Horizontal Strip (${s.frames.length}x1)</option>
          </select>
        </label>
        <label class="imp-field">
          <span>Scale</span>
          <select id="exp-scale" class="select mono">
            <option value="1">1x (native)</option>
            <option value="2">2x</option>
            <option value="4">4x</option>
            <option value="8">8x</option>
          </select>
        </label>
        <div class="field-row">
          <button type="button" class="btn btn--sm btn--full" id="exp-gif">Export GIF</button>
          <button type="button" class="btn btn--sm btn--full" id="exp-atlas">Atlas JSON</button>
        </div>
        <div class="modal-divider"></div>
        <div class="field-row">
          <button type="button" class="btn btn--sm btn--full" id="exp-json">Save Project</button>
          <label class="btn btn--sm btn--full btn-file-label">
            Load Project
            <input type="file" id="imp-json" accept="application/json,.json" hidden />
          </label>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn--accent" id="exp-go">Download PNG</button>
      </div>
    </div>
  `;

  const close = () => overlay.remove();
  const getOpts = () => ({
    mode: overlay.querySelector('#exp-mode').value,
    scale: Number(overlay.querySelector('#exp-scale').value) || 1
  });

  overlay.querySelector('#exp-go').addEventListener('click', () => {
    const cur = store.get();
    const out = exportSpriteSheetPng(cur.frames, cur.width, cur.height, cur.sheetLayout, getOpts());
    close();
    bus.emit('toast', { message: `Exported ${out.cols}x${out.rows} sheet at ${out.scale}x` });
  });

  overlay.querySelector('#exp-gif').addEventListener('click', () => {
    const cur = store.get();
    exportAnimatedGif(cur.frames, cur.width, cur.height, cur.fps, getOpts().scale);
    bus.emit('toast', { message: `Exported animated GIF at ${cur.fps} FPS` });
  });

  overlay.querySelector('#exp-atlas').addEventListener('click', () => {
    const { mode, scale } = getOpts();
    downloadAtlasJson(store.get(), mode, scale);
    bus.emit('toast', { message: 'Exported sprite atlas JSON' });
  });

  overlay.querySelector('#exp-json').addEventListener('click', () => {
    exportProjectJson(store.get());
    bus.emit('toast', { message: 'Saved project JSON' });
  });

  overlay.querySelector('#imp-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const w = Number(parsed.width) || 16;
      const h = Number(parsed.height) || 16;
      const frames = Array.isArray(parsed.frames)
        ? parsed.frames.map((f) => createFrame(w, h, f.pixels, f.enabled !== false, f.layers))
        : [];
      if (!frames.length) throw new Error('Project file has no frames.');
      store.replaceProject(w, h, frames, parsed.sheetLayout || null);
      if (parsed.fps) store.patch({ fps: parsed.fps }, 'ui:change');
      if (Array.isArray(parsed.palette)) store.patch({ palette: parsed.palette }, 'ui:change');
      close();
      bus.emit('toast', { message: `Loaded project (${frames.length} frames)` });
    } catch (err) {
      bus.emit('toast', { message: err.message, type: 'error' });
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('button')?.dataset?.action === 'cancel') close();
  });

  document.body.appendChild(overlay);
}

import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { clampFrameSize, createFrame } from '../../core/state-helpers.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { exportFramePng } from '../../utils/sheet-io.js';
import { extractPalette } from '../../utils/pixel-ops.js';
import { openConfirmModal } from '../modal/modal.js';
import { openImportSheetModal } from '../modal/import-modal.js';
import { openExportSheetModal } from '../modal/export-modal.js';

export function createHeader() {
  const el = document.createElement('header');
  el.className = 'topbar';

  const s = store.get();
  el.innerHTML = `
    <div class="topbar__brand">
      <span class="brand-dot" aria-hidden="true"></span>
      <span class="brand-name">SpriteMaker</span>
    </div>

    <div class="topbar__group" aria-label="Frame dimensions">
      <label class="size-field">
        <span class="muted-label">W</span>
        <input id="frame-w" class="input mono input--sm" type="number" min="1" max="128" value="${escapeHtml(s.width)}" />
      </label>
      <span class="muted-label">&times;</span>
      <label class="size-field">
        <span class="muted-label">H</span>
        <input id="frame-h" class="input mono input--sm" type="number" min="1" max="128" value="${escapeHtml(s.height)}" />
      </label>
      <button type="button" class="btn btn--sm" id="apply-size">Set</button>
      <select id="size-preset" class="select mono" aria-label="Preset frame sizes">
        <option value="">Preset</option>
        <option value="8">8x8</option>
        <option value="16">16x16</option>
        <option value="32">32x32</option>
        <option value="64">64x64</option>
      </select>
    </div>

    <div class="topbar__group">
      <button type="button" class="btn btn--sm" id="btn-undo" title="Undo (Ctrl+Z)">Undo</button>
      <button type="button" class="btn btn--sm" id="btn-redo" title="Redo (Ctrl+Y)">Redo</button>
      <button type="button" class="btn btn--sm" id="btn-import">Import</button>
      <button type="button" class="btn btn--sm" id="btn-export-frame">Frame PNG</button>
      <button type="button" class="btn btn--sm btn--accent" id="btn-export-sheet">Sheet PNG</button>
      <button type="button" class="btn btn--sm" id="btn-clear" title="Clear active frame">Clear</button>
    </div>
  `;

  const wInput = el.querySelector('#frame-w');
  const hInput = el.querySelector('#frame-h');
  const preset = el.querySelector('#size-preset');

  const applySize = (w, h) => {
    const nw = clampFrameSize(w);
    const nh = clampFrameSize(h);
    store.resize(nw, nh);
    wInput.value = nw;
    hInput.value = nh;
    bus.emit('toast', { message: `Frame size set to ${nw}x${nh}` });
  };

  el.querySelector('#apply-size').addEventListener('click', () => {
    applySize(wInput.value, hInput.value);
  });

  preset.addEventListener('change', () => {
    if (!preset.value) return;
    const size = Number(preset.value);
    applySize(size, size);
    preset.value = '';
  });

  el.querySelector('#btn-undo').addEventListener('click', () => store.undo());
  el.querySelector('#btn-redo').addEventListener('click', () => store.redo());

  el.querySelector('#btn-import').addEventListener('click', () => {
    const cur = store.get();
    openImportSheetModal({
      defaultW: cur.width,
      defaultH: cur.height,
      defaultFps: cur.fps,
      onImport: ({ width, height, frames, fps, layout }) => {
        store.replaceProject(width, height, frames, layout);
        const extracted = extractPalette(frames, 16);
        const updates = { fps, rangeStart: 0, rangeEnd: null };
        if (extracted.length > 0) updates.palette = extracted;
        store.patch(updates, 'ui:change');
        bus.emit('toast', {
          message: `Loaded ${frames.length} frame(s) as ${layout.cols}x${layout.rows} at ${width}x${height} (${fps} FPS)`
        });
      }
    });
  });

  el.querySelector('#btn-export-frame').addEventListener('click', () => {
    const cur = store.get();
    const frame = store.getActiveFrame();
    exportFramePng(frame, cur.width, cur.height, 1, `sprite-f${cur.activeFrameIndex + 1}.png`);
  });

  el.querySelector('#btn-export-sheet').addEventListener('click', () => {
    openExportSheetModal();
  });

  el.querySelector('#btn-clear').addEventListener('click', () => {
    openConfirmModal({
      title: 'Clear Frame',
      message: 'Erase all pixels in the current frame?',
      confirmText: 'Clear',
      onConfirm: () => {
        const cur = store.get();
        store.pushHistory();
        cur.frames[cur.activeFrameIndex] = createFrame(cur.width, cur.height);
        store.emitChange('frames:change');
      }
    });
  });

  bus.on('frames:change', (next) => {
    wInput.value = next.width;
    hInput.value = next.height;
  });

  return el;
}

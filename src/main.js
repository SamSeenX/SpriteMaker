import './styles/tokens.css';
import './styles/reset.css';
import './styles/layout.css';
import './styles/controls.css';
import './styles/panels.css';
import './styles/import-modal.css';
import './styles/polish.css';
import './styles/layers.css';

import { bus } from './core/event-bus.js';
import { installErrorBoundary } from './core/error-boundary.js';
import { store } from './core/store.js';
import { extractPalette, shiftPixels } from './utils/pixel-ops.js';
import { clearSelectionPixels, copySelection, hasSelection, movePixelsByOffset, pasteClipboard } from './utils/selection.js';
import { mountToastContainer } from './components/toast/toast.js';
import { createHeader } from './components/header/header.js';
import { createToolbar } from './components/toolbar/toolbar.js';
import { createCanvasEditor } from './components/canvas-editor/editor.js';
import { createPreviewPanel } from './components/preview/preview.js';
import { createLayersPanel } from './components/layers/layers-panel.js';
import { createHistoryPanel } from './components/history/history-panel.js';
import { createTimeline } from './components/timeline/timeline.js';
import { openImportSheetModal } from './components/modal/import-modal.js';

function handleClipboardAction(action) {
  const s = store.get();
  const layer = store.getActiveLayer();
  if (!layer) return;

  if (action === 'copy' || action === 'cut') {
    const clip = copySelection(layer.pixels, s.selection, s.width, s.height);
    if (!clip) {
      bus.emit('toast', { message: 'Nothing selected to copy.' });
      return;
    }
    s.clipboard = clip;
    if (action === 'cut' && hasSelection(s.selection)) {
      store.pushHistory('Cut Selection');
      layer.pixels = clearSelectionPixels(layer.pixels, s.selection);
      s.selection = null;
      store.emitChange('frames:change');
      bus.emit('toast', { message: 'Cut selection' });
    } else {
      bus.emit('toast', { message: `Copied ${clip.cells.length} px` });
    }
  } else if (action === 'paste') {
    if (!s.clipboard) {
      bus.emit('toast', { message: 'Clipboard is empty.' });
      return;
    }
    store.pushHistory('Paste Selection');
    const res = pasteClipboard(layer.pixels, s.clipboard, s.width, s.height);
    layer.pixels = res.pixels;
    s.selection = res.mask;
    s.tool = 'move';
    store.emitChange('frames:change');
    store.emitChange('ui:change');
    bus.emit('toast', { message: 'Pasted to active layer (drag to move)' });
  }
}

function bindShortcuts() {
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); return store.undo(); }
    if ((mod && key === 'y') || (mod && e.shiftKey && key === 'z')) { e.preventDefault(); return store.redo(); }
    if (mod && key === 'c') { e.preventDefault(); return handleClipboardAction('copy'); }
    if (mod && key === 'x') { e.preventDefault(); return handleClipboardAction('cut'); }
    if (mod && key === 'v') { e.preventDefault(); return handleClipboardAction('paste'); }
    if (mod && key === 'd') { e.preventDefault(); return store.patch({ selection: null }, 'ui:change'); }
    if (key === 'escape') { return store.patch({ selection: null }, 'ui:change'); }
    if (key === ' ') { e.preventDefault(); return store.patch({ isPlaying: !store.get().isPlaying }, 'ui:change'); }

    const nudgeMap = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (nudgeMap[key]) {
      e.preventDefault();
      const s = store.get();
      const layer = store.getActiveLayer();
      if (!layer) return;
      const [dx, dy] = nudgeMap[key];
      store.pushHistory(hasSelection(s.selection) ? 'Move Selection' : 'Nudge Layer');
      if (hasSelection(s.selection)) {
        const res = movePixelsByOffset(layer.pixels, s.selection, s.width, s.height, dx, dy);
        layer.pixels = res.pixels;
        s.selection = res.mask;
      } else {
        layer.pixels = shiftPixels(layer.pixels, s.width, s.height, dx, dy);
      }
      return store.emitChange('frames:change');
    }

    if (key === ',' || key === '.') {
      e.preventDefault();
      const s = store.get();
      if (s.frames.length <= 1) return;
      const next = (s.activeFrameIndex + (key === ',' ? -1 : 1) + s.frames.length) % s.frames.length;
      return store.patch({ activeFrameIndex: next }, 'frames:change');
    }

    const toolMap = {
      b: 'pencil', e: 'eraser', g: 'fill', i: 'picker',
      l: 'line', r: 'rect', c: 'circle', m: 'box-select', q: 'lasso', v: 'move'
    };
    if (toolMap[key]) store.patch({ tool: toolMap[key] }, 'ui:change');
  });
}

function bindDragDrop() {
  const dropEl = document.createElement('div');
  dropEl.className = 'drop-overlay';
  dropEl.hidden = true;
  dropEl.innerHTML = `<div class="drop-overlay__card"><div class="drop-overlay__title">Drop sprite sheet</div><div class="drop-overlay__sub">Auto-detect grid, size &amp; FPS</div></div>`;
  document.body.appendChild(dropEl);

  let dragDepth = 0;
  const isFileDrag = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragDepth += 1; dropEl.hidden = false; });
  window.addEventListener('dragover', (e) => { if (isFileDrag(e)) e.preventDefault(); });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) dropEl.hidden = true; });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropEl.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const cur = store.get();
    openImportSheetModal({
      defaultW: cur.width, defaultH: cur.height, defaultFps: cur.fps, initialFile: file,
      onImport: ({ width, height, frames, fps, layout }) => {
        store.replaceProject(width, height, frames, layout);
        const extracted = extractPalette(frames, 16);
        store.patch({ fps, rangeStart: 0, rangeEnd: null, ...(extracted.length ? { palette: extracted } : {}) }, 'ui:change');
        bus.emit('toast', { message: `Loaded ${frames.length} frame(s) as ${layout.cols}x${layout.rows}` });
      }
    });
  });
}

function bootstrap() {
  installErrorBoundary();
  mountToastContainer();
  bus.on('clipboard:action', handleClipboardAction);

  const root = document.getElementById('app');
  if (!root) return;

  const rightRail = createPreviewPanel();
  rightRail.appendChild(createLayersPanel());
  rightRail.appendChild(createHistoryPanel());

  const workspace = document.createElement('div');
  workspace.className = 'workspace';
  workspace.appendChild(createToolbar());
  workspace.appendChild(createCanvasEditor());
  workspace.appendChild(rightRail);

  root.appendChild(createHeader());
  root.appendChild(workspace);
  root.appendChild(createTimeline());

  bindShortcuts();
  bindDragDrop();
}

bootstrap();

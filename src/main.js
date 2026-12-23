import './styles/tokens.css';
import './styles/reset.css';
import './styles/layout.css';
import './styles/controls.css';
import './styles/panels.css';
import './styles/import-modal.css';
import './styles/polish.css';

import { bus } from './core/event-bus.js';
import { installErrorBoundary } from './core/error-boundary.js';
import { store } from './core/store.js';
import { extractPalette, shiftPixels } from './utils/pixel-ops.js';
import { mountToastContainer } from './components/toast/toast.js';
import { createHeader } from './components/header/header.js';
import { createToolbar } from './components/toolbar/toolbar.js';
import { createCanvasEditor } from './components/canvas-editor/editor.js';
import { createPreviewPanel } from './components/preview/preview.js';
import { createTimeline } from './components/timeline/timeline.js';
import { openImportSheetModal } from './components/modal/import-modal.js';

function bindShortcuts() {
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      store.undo();
      return;
    }
    if ((mod && key === 'y') || (mod && e.shiftKey && key === 'z')) {
      e.preventDefault();
      store.redo();
      return;
    }
    if (key === ' ') {
      e.preventDefault();
      store.patch({ isPlaying: !store.get().isPlaying }, 'ui:change');
      return;
    }
    const nudgeMap = {
      arrowleft: [-1, 0],
      arrowright: [1, 0],
      arrowup: [0, -1],
      arrowdown: [0, 1]
    };
    if (nudgeMap[key]) {
      e.preventDefault();
      const s = store.get();
      const frame = store.getActiveFrame();
      if (!frame) return;
      const [dx, dy] = nudgeMap[key];
      store.pushHistory();
      frame.pixels = shiftPixels(frame.pixels, s.width, s.height, dx, dy);
      store.emitChange('frames:change');
      return;
    }
    if (key === ',' || key === '.') {
      e.preventDefault();
      const s = store.get();
      if (s.frames.length <= 1) return;
      const delta = key === ',' ? -1 : 1;
      const next = (s.activeFrameIndex + delta + s.frames.length) % s.frames.length;
      store.patch({ activeFrameIndex: next }, 'frames:change');
      return;
    }
    const toolMap = { b: 'pencil', e: 'eraser', g: 'fill', i: 'picker', l: 'line', r: 'rect', c: 'circle' };
    if (toolMap[key]) {
      store.patch({ tool: toolMap[key] }, 'ui:change');
    }
  });
}

function bindDragDrop() {
  const dropEl = document.createElement('div');
  dropEl.className = 'drop-overlay';
  dropEl.hidden = true;
  dropEl.innerHTML = `
    <div class="drop-overlay__card">
      <div class="drop-overlay__title">Drop sprite sheet</div>
      <div class="drop-overlay__sub">Auto-detect grid, size &amp; FPS</div>
    </div>
  `;
  document.body.appendChild(dropEl);

  let dragDepth = 0;
  const isImageDrag = (e) =>
    Array.from(e.dataTransfer?.types || []).includes('Files');

  window.addEventListener('dragenter', (e) => {
    if (!isImageDrag(e)) return;
    e.preventDefault();
    dragDepth += 1;
    dropEl.hidden = false;
  });

  window.addEventListener('dragover', (e) => {
    if (!isImageDrag(e)) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropEl.hidden = true;
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropEl.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const cur = store.get();
    openImportSheetModal({
      defaultW: cur.width,
      defaultH: cur.height,
      defaultFps: cur.fps,
      initialFile: file,
      onImport: ({ width, height, frames, fps, layout }) => {
        store.replaceProject(width, height, frames, layout);
        const extracted = extractPalette(frames, 16);
        const updates = { fps, rangeStart: 0, rangeEnd: null };
        if (extracted.length > 0) updates.palette = extracted;
        store.patch(updates, 'ui:change');
        bus.emit('toast', {
          message: `Loaded ${frames.length} frame(s) as ${layout.cols}x${layout.rows}`
        });
      }
    });
  });
}

function bootstrap() {
  installErrorBoundary();
  mountToastContainer();

  const root = document.getElementById('app');
  if (!root) return;

  const workspace = document.createElement('div');
  workspace.className = 'workspace';
  workspace.appendChild(createToolbar());
  workspace.appendChild(createCanvasEditor());
  workspace.appendChild(createPreviewPanel());

  root.appendChild(createHeader());
  root.appendChild(workspace);
  root.appendChild(createTimeline());

  bindShortcuts();
  bindDragDrop();
}

bootstrap();

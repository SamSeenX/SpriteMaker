import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { clamp } from '../../core/state-helpers.js';
import { escapeHtml } from '../../utils/sanitize.js';

const TOOLS = [
  { id: 'pencil', name: 'Pencil', key: 'B', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.5l2 2-8.2 8.2-2.8.8.8-2.8 8.2-8.2z"/></svg>' },
  { id: 'eraser', name: 'Eraser', key: 'E', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.5h7M2.8 10.2l5.9-5.9a1.5 1.5 0 012.1 0l2.4 2.4a1.5 1.5 0 010 2.1l-4.7 4.7H6L2.8 10.2z"/></svg>' },
  { id: 'fill', name: 'Fill', key: 'G', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l4.8-4.8a1 1 0 011.4 0l3.1 3.1a1 1 0 010 1.4L7.5 13 3 8.5z"/><path d="M12.5 11.5c.8.8 1 1.6 1 2a1 1 0 01-2 0c0-.4.2-1.2 1-2z"/></svg>' },
  { id: 'picker', name: 'Pick', key: 'I', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3M9.5 3.5l3 3-6.5 6.5H3v-3l6.5-6.5z"/></svg>' },
  { id: 'line', name: 'Line', key: 'L', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 13L13 3"/></svg>' },
  { id: 'rect', name: 'Rect', key: 'R', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="3" y="3.5" width="10" height="9" rx="1"/></svg>' },
  { id: 'circle', name: 'Circle', key: 'C', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5"/></svg>' },
  { id: 'box-select', name: 'Box', key: 'M', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"><rect x="2.5" y="2.5" width="11" height="11"/></svg>' },
  { id: 'lasso', name: 'Lasso', key: 'Q', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.2 1.8"><path d="M3 7c0-3 3-4.5 6-4s4.5 2.5 4 5.5-3.5 4-6.5 3.5S3 10 3 7z"/></svg>' },
  { id: 'move', name: 'Move', key: 'V', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v12M2 8h12M6 4l2-2 2 2M6 12l2 2 2-2M4 6l-2 2 2 2M12 6l2 2-2 2"/></svg>' }
];

export function createToolbar() {
  const el = document.createElement('aside');
  el.className = 'rail rail--left';

  const render = () => {
    const s = store.get();
    const toolButtons = TOOLS.map(
      (t) => `
      <button
        type="button"
        class="tool-btn ${s.tool === t.id ? 'is-active' : ''}"
        data-tool="${escapeHtml(t.id)}"
        title="${escapeHtml(t.name)} (${escapeHtml(t.key)})"
        aria-pressed="${s.tool === t.id}"
      >
        <span class="tool-icon" aria-hidden="true">${t.icon}</span>
        <span class="tool-meta">
          <span class="tool-name">${escapeHtml(t.name)}</span>
          <span class="tool-kbd mono">${escapeHtml(t.key)}</span>
        </span>
      </button>`
    ).join('');

    const swatches = s.palette
      .map(
        (hex) => `
      <button
        type="button"
        class="swatch ${s.color.toLowerCase() === hex.toLowerCase() ? 'is-active' : ''}"
        data-color="${escapeHtml(hex)}"
        style="background:${escapeHtml(hex)}"
        title="${escapeHtml(hex)}"
        aria-label="Color ${escapeHtml(hex)}"
      ></button>`
      )
      .join('');

    el.innerHTML = `
      <div class="rail-section">
        <div class="section-label">Tools</div>
        <div class="tool-grid">${toolButtons}</div>
        <div class="clip-row">
          <button type="button" class="btn btn--sm" data-clip="copy" title="Copy selection (Ctrl+C)">Copy</button>
          <button type="button" class="btn btn--sm" data-clip="cut" title="Cut selection (Ctrl+X)">Cut</button>
          <button type="button" class="btn btn--sm" data-clip="paste" title="Paste (Ctrl+V)">Paste</button>
        </div>
      </div>

      <div class="rail-section">
        <div class="section-label">Color</div>
        <div class="color-row">
          <input type="color" id="color-picker" class="color-input" value="${escapeHtml(s.color)}" aria-label="Active color" />
          <span class="mono color-hex">${escapeHtml(s.color.toUpperCase())}</span>
        </div>
        <label class="range-field">
          <div class="range-head">
            <span>Opacity</span>
            <span class="mono" id="alpha-value">${escapeHtml(s.brushAlpha)}%</span>
          </div>
          <input type="range" id="alpha-slider" min="10" max="100" step="5" value="${escapeHtml(s.brushAlpha)}" />
        </label>
        <div class="swatch-grid">${swatches}</div>
      </div>

      <div class="rail-section">
        <div class="section-label">View</div>
        <div class="toggle-list">
          <button type="button" class="btn btn--sm ${s.showGrid ? 'is-on' : ''}" data-toggle="showGrid">Grid</button>
          <button type="button" class="btn btn--sm ${s.onionSkin ? 'is-on' : ''}" data-toggle="onionSkin">Onion</button>
          <button type="button" class="btn btn--sm ${s.mirrorX ? 'is-on' : ''}" data-toggle="mirrorX">Mirror X</button>
          <button type="button" class="btn btn--sm ${s.mirrorY ? 'is-on' : ''}" data-toggle="mirrorY">Mirror Y</button>
        </div>
      </div>
    `;

    el.querySelector('#color-picker').addEventListener('input', (e) => {
      store.patch({ color: e.target.value }, 'ui:change');
    });

    const alphaSlider = el.querySelector('#alpha-slider');
    const alphaVal = el.querySelector('#alpha-value');
    alphaSlider.addEventListener('input', () => {
      const val = clamp(Number(alphaSlider.value) || 100, 10, 100);
      alphaVal.textContent = `${val}%`;
      store.get().brushAlpha = val;
      store.scheduleSave();
    });
  };

  el.addEventListener('click', (e) => {
    const toolBtn = e.target.closest('[data-tool]');
    if (toolBtn) {
      store.patch({ tool: toolBtn.dataset.tool }, 'ui:change');
      return;
    }
    const clipBtn = e.target.closest('[data-clip]');
    if (clipBtn) {
      bus.emit('clipboard:action', clipBtn.dataset.clip);
      return;
    }
    const swatch = e.target.closest('[data-color]');
    if (swatch) {
      store.patch({ color: swatch.dataset.color }, 'ui:change');
      return;
    }
    const toggleBtn = e.target.closest('[data-toggle]');
    if (toggleBtn) {
      const key = toggleBtn.dataset.toggle;
      store.patch({ [key]: !store.get()[key] }, 'ui:change');
    }
  });

  bus.on('ui:change', render);
  render();
  return el;
}

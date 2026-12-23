import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { createLayer } from '../../core/state-helpers.js';
import { escapeHtml } from '../../utils/sanitize.js';

export function createLayersPanel() {
  const el = document.createElement('div');
  el.className = 'rail-section layers-section';

  const render = () => {
    const s = store.get();
    const frame = store.getActiveFrame();
    const layers = frame?.layers || [];

    // Render top-most layer first so visual stack matches compositing order
    const rows = layers
      .map((layer, idx) => ({ layer, idx }))
      .reverse()
      .map(({ layer, idx }) => {
        const isActive = idx === s.activeLayerIndex;
        const vis = layer.visible !== false;
        return `
        <div class="layer-row ${isActive ? 'is-active' : ''}" data-layer-idx="${idx}">
          <button
            type="button"
            class="layer-eye ${vis ? 'is-on' : ''}"
            data-layer-eye="${idx}"
            title="${vis ? 'Hide layer' : 'Show layer'}"
            aria-pressed="${vis}"
          >${vis ? '●' : '○'}</button>
          <span class="layer-name">${escapeHtml(layer.name)}</span>
        </div>`;
      })
      .join('');

    el.innerHTML = `
      <div class="layers-head">
        <span class="section-label">Layers</span>
        <div class="layers-btns">
          <button type="button" class="btn btn--xs" data-act="add" title="Add layer">+</button>
          <button type="button" class="btn btn--xs" data-act="dup" title="Duplicate layer">Dup</button>
          <button type="button" class="btn btn--xs" data-act="up" title="Move layer up">&uarr;</button>
          <button type="button" class="btn btn--xs" data-act="down" title="Move layer down">&darr;</button>
          <button type="button" class="btn btn--xs" data-act="del" title="Delete layer">&times;</button>
        </div>
      </div>
      <div class="layers-list">${rows}</div>
    `;
  };

  el.addEventListener('click', (e) => {
    const eye = e.target.closest('[data-layer-eye]');
    if (eye) {
      e.stopPropagation();
      const idx = Number(eye.dataset.layerEye);
      const layer = store.getActiveFrame()?.layers?.[idx];
      if (!layer) return;
      layer.visible = layer.visible === false;
      store.emitChange('frames:change');
      return;
    }

    const row = e.target.closest('[data-layer-idx]');
    if (row) {
      store.patch({ activeLayerIndex: Number(row.dataset.layerIdx) }, 'frames:change');
      return;
    }

    const act = e.target.closest('[data-act]')?.dataset?.act;
    if (!act) return;

    const s = store.get();
    const frame = store.getActiveFrame();
    if (!frame) return;
    const layers = frame.layers;
    const idx = s.activeLayerIndex;

    if (act === 'add') {
      store.pushHistory('Add Layer');
      layers.push(createLayer(s.width, s.height, `Layer ${layers.length + 1}`));
      s.activeLayerIndex = layers.length - 1;
      store.emitChange('frames:change');
    } else if (act === 'dup') {
      const cur = layers[idx];
      if (!cur) return;
      store.pushHistory('Duplicate Layer');
      layers.splice(idx + 1, 0, createLayer(s.width, s.height, `${cur.name} copy`, cur.pixels, cur.visible));
      s.activeLayerIndex = idx + 1;
      store.emitChange('frames:change');
    } else if (act === 'del') {
      if (layers.length <= 1) {
        bus.emit('toast', { message: 'Keep at least one layer.' });
        return;
      }
      store.pushHistory('Delete Layer');
      layers.splice(idx, 1);
      s.activeLayerIndex = Math.max(0, Math.min(idx, layers.length - 1));
      store.emitChange('frames:change');
    } else if (act === 'up' && idx < layers.length - 1) {
      store.pushHistory();
      const [item] = layers.splice(idx, 1);
      layers.splice(idx + 1, 0, item);
      s.activeLayerIndex = idx + 1;
      store.emitChange('frames:change');
    } else if (act === 'down' && idx > 0) {
      store.pushHistory();
      const [item] = layers.splice(idx, 1);
      layers.splice(idx - 1, 0, item);
      s.activeLayerIndex = idx - 1;
      store.emitChange('frames:change');
    }
  });

  bus.on('frames:change', render);
  render();
  return el;
}

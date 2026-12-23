import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { escapeHtml } from '../../utils/sanitize.js';

export function createHistoryPanel() {
  const el = document.createElement('div');
  el.className = 'rail-section history-section';

  const render = () => {
    const { undo, redoCount } = store.getHistorySummary();
    const recent = undo.slice(-8).reverse();
    const items = recent.length
      ? recent
          .map(
            (entry) => `
          <button type="button" class="layer-row history-row" data-undo-idx="${entry.index}" title="Restore state before ${escapeHtml(entry.label)}">
            <span class="layer-name">${escapeHtml(entry.label)}</span>
          </button>`
          )
          .join('')
      : '<div class="muted-label">No edits yet</div>';

    el.innerHTML = `
      <div class="layers-head">
        <span class="section-label">History (${undo.length})</span>
        <div class="layers-btns">
          <button type="button" class="btn btn--xs" data-hist="undo" ${undo.length === 0 ? 'disabled' : ''} title="Undo (Ctrl+Z)">Undo</button>
          <button type="button" class="btn btn--xs" data-hist="redo" ${redoCount === 0 ? 'disabled' : ''} title="Redo (Ctrl+Y)">Redo</button>
        </div>
      </div>
      <div class="layers-list">${items}</div>
    `;
  };

  el.addEventListener('click', (e) => {
    const act = e.target.closest('[data-hist]')?.dataset?.hist;
    if (act === 'undo') return store.undo();
    if (act === 'redo') return store.redo();

    const row = e.target.closest('[data-undo-idx]');
    if (row) {
      store.jumpToUndoIndex(Number(row.dataset.undoIdx));
    }
  });

  bus.on('history:change', render);
  render();
  return el;
}

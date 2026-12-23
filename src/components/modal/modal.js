import { escapeHtml } from '../../utils/sanitize.js';
export { openImportSheetModal } from './import-modal.js';

export function openConfirmModal({ title, message, confirmText = 'Confirm', onConfirm }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="modal-card">
      <h3 class="modal-title">${escapeHtml(title)}</h3>
      <p class="modal-body">${escapeHtml(message)}</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn--accent" data-action="confirm">${escapeHtml(confirmText)}</button>
      </div>
    </div>
  `;

  const close = () => overlay.remove();

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
    const action = e.target.closest('button')?.dataset?.action;
    if (action === 'cancel') close();
    if (action === 'confirm') {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    }
  });

  document.body.appendChild(overlay);
}

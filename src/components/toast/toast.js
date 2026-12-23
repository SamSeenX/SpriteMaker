import { bus } from '../../core/event-bus.js';
import { escapeHtml } from '../../utils/sanitize.js';

export function mountToastContainer() {
  const wrap = document.createElement('div');
  wrap.className = 'toast-stack';
  wrap.setAttribute('aria-live', 'polite');
  document.body.appendChild(wrap);

  bus.on('toast', ({ message, type = 'info' }) => {
    const el = document.createElement('div');
    el.className = `toast toast--${escapeHtml(type)}`;
    el.innerHTML = escapeHtml(message);
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('toast--out');
      setTimeout(() => el.remove(), 220);
    }, 2800);
  });
}

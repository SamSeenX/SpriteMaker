import { bus } from './event-bus.js';

export function installErrorBoundary() {
  window.addEventListener('error', (event) => {
    const msg = event?.message || 'Unexpected runtime error';
    bus.emit('toast', { message: msg, type: 'error' });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg =
      typeof reason === 'string'
        ? reason
        : reason?.message || 'Unexpected async error';
    bus.emit('toast', { message: msg, type: 'error' });
  });
}

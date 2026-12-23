class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    const group = this.listeners.get(event);
    if (!group) return;
    group.delete(callback);
    if (group.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit(event, payload) {
    const group = this.listeners.get(event);
    if (!group) return;
    group.forEach((callback) => {
      try {
        callback(payload);
      } catch (err) {
        console.error(`[EventBus] listener error for "${event}":`, err);
      }
    });
  }
}

export const bus = new EventBus();

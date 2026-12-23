import { bus } from './event-bus.js';
import { hydrateFromIdb, loadState, persistState } from './persistence.js';
import {
  clamp,
  clampFrameSize,
  cloneFrames,
  createFrame,
  resizeFramePixels
} from './state-helpers.js';
import { getFrameLayer } from '../utils/composite.js';

const MAX_HISTORY = 40;

class Store {
  constructor() {
    this.state = loadState();
    this.undoStack = [];
    this.redoStack = [];
    this.saveTimer = null;
    this.hydrate();
  }

  async hydrate() {
    const idbState = await hydrateFromIdb();
    if (idbState) {
      this.state = { ...this.state, ...idbState, selection: null, clipboard: this.state.clipboard };
      bus.emit('frames:change', this.state);
      bus.emit('state:change', this.state);
    }
  }

  get() {
    return this.state;
  }

  getActiveFrame() {
    return this.state.frames[this.state.activeFrameIndex];
  }

  getActiveLayer() {
    return getFrameLayer(this.getActiveFrame(), this.state.activeLayerIndex);
  }

  emitChange(topic = 'state:change') {
    const frame = this.getActiveFrame();
    if (frame && frame.layers.length > 0) {
      this.state.activeLayerIndex = clamp(this.state.activeLayerIndex, 0, frame.layers.length - 1);
    }
    bus.emit(topic, this.state);
    if (topic !== 'state:change') bus.emit('state:change', this.state);
    this.scheduleSave();
  }

  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => persistState(this.state), 250);
  }

  snapshot(label = 'Edit') {
    return {
      label,
      width: this.state.width,
      height: this.state.height,
      sheetLayout: this.state.sheetLayout ? { ...this.state.sheetLayout } : null,
      activeFrameIndex: this.state.activeFrameIndex,
      activeLayerIndex: this.state.activeLayerIndex,
      frames: cloneFrames(this.state.frames)
    };
  }

  restoreSnapshot(snap) {
    this.state.width = snap.width;
    this.state.height = snap.height;
    this.state.sheetLayout = snap.sheetLayout;
    this.state.frames = snap.frames;
    this.state.activeFrameIndex = clamp(snap.activeFrameIndex, 0, snap.frames.length - 1);
    const maxLayer = Math.max(0, this.state.frames[this.state.activeFrameIndex].layers.length - 1);
    this.state.activeLayerIndex = clamp(snap.activeLayerIndex, 0, maxLayer);
    this.state.selection = null;
    this.emitChange('frames:change');
    bus.emit('history:change', this.getHistorySummary());
  }

  getHistorySummary() {
    return {
      undo: this.undoStack.map((s, i) => ({ index: i, label: s.label || 'Edit' })),
      redoCount: this.redoStack.length
    };
  }

  pushHistory(label = 'Edit') {
    this.undoStack.push(this.snapshot(label));
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack.length = 0;
    bus.emit('history:change', this.getHistorySummary());
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const prev = this.undoStack.pop();
    this.redoStack.push(this.snapshot(prev.label || 'Edit'));
    this.restoreSnapshot(prev);
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const next = this.redoStack.pop();
    this.undoStack.push(this.snapshot(next.label || 'Edit'));
    this.restoreSnapshot(next);
  }

  jumpToUndoIndex(targetIndex) {
    if (targetIndex < 0 || targetIndex >= this.undoStack.length) return;
    while (this.undoStack.length > targetIndex + 1) {
      const step = this.undoStack.pop();
      this.redoStack.push(step);
    }
    this.undo();
  }

  patch(updates, topic = 'ui:change') {
    Object.assign(this.state, updates);
    this.emitChange(topic);
  }

  resize(nextW, nextH) {
    const w = clampFrameSize(nextW);
    const h = clampFrameSize(nextH);
    if (w === this.state.width && h === this.state.height) return;
    this.pushHistory();
    const oldW = this.state.width;
    const oldH = this.state.height;
    this.state.frames = this.state.frames.map((f) => ({
      ...f,
      layers: f.layers.map((l) => ({
        ...l,
        pixels: resizeFramePixels(l.pixels, oldW, oldH, w, h)
      }))
    }));
    this.state.width = w;
    this.state.height = h;
    this.state.sheetLayout = null;
    this.state.selection = null;
    this.emitChange('frames:change');
  }

  replaceProject(width, height, frames, sheetLayout = null) {
    this.pushHistory();
    this.state.width = clampFrameSize(width);
    this.state.height = clampFrameSize(height);
    this.state.frames = frames.length ? frames : [createFrame(this.state.width, this.state.height)];
    this.state.sheetLayout = sheetLayout ? { ...sheetLayout } : null;
    this.state.activeFrameIndex = 0;
    this.state.activeLayerIndex = 0;
    this.state.selection = null;
    this.emitChange('frames:change');
  }
}

export const store = new Store();

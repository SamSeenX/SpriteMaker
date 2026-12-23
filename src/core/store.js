import { bus } from './event-bus.js';
import { hydrateFromIdb, loadState, persistState } from './persistence.js';
import {
  clamp,
  clampFrameSize,
  cloneFrames,
  createFrame,
  resizeFramePixels
} from './state-helpers.js';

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
      this.state = { ...this.state, ...idbState };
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

  emitChange(topic = 'state:change') {
    bus.emit(topic, this.state);
    if (topic !== 'state:change') bus.emit('state:change', this.state);
    this.scheduleSave();
  }

  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => persistState(this.state), 250);
  }

  snapshot() {
    return {
      width: this.state.width,
      height: this.state.height,
      sheetLayout: this.state.sheetLayout ? { ...this.state.sheetLayout } : null,
      activeFrameIndex: this.state.activeFrameIndex,
      frames: cloneFrames(this.state.frames)
    };
  }

  restoreSnapshot(snap) {
    this.state.width = snap.width;
    this.state.height = snap.height;
    this.state.sheetLayout = snap.sheetLayout;
    this.state.frames = snap.frames;
    this.state.activeFrameIndex = clamp(snap.activeFrameIndex, 0, snap.frames.length - 1);
    this.emitChange('frames:change');
  }

  pushHistory() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(this.snapshot());
    this.restoreSnapshot(this.undoStack.pop());
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(this.snapshot());
    this.restoreSnapshot(this.redoStack.pop());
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
      id: f.id,
      pixels: resizeFramePixels(f.pixels, oldW, oldH, w, h)
    }));
    this.state.width = w;
    this.state.height = h;
    this.state.sheetLayout = null;
    this.emitChange('frames:change');
  }

  replaceProject(width, height, frames, sheetLayout = null) {
    this.pushHistory();
    this.state.width = clampFrameSize(width);
    this.state.height = clampFrameSize(height);
    this.state.frames = frames.length ? frames : [createFrame(this.state.width, this.state.height)];
    this.state.sheetLayout = sheetLayout ? { ...sheetLayout } : null;
    this.state.activeFrameIndex = 0;
    this.emitChange('frames:change');
  }
}

export const store = new Store();

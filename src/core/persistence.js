import { idbLoad, idbSave } from './idb.js';
import {
  DEFAULT_PALETTE,
  clamp,
  clampFrameSize,
  createFrame,
  createStarterFrame
} from './state-helpers.js';

const STORAGE_KEY = 'spritemaker_v1_state';

export function defaultState() {
  const width = 16;
  const height = 16;
  return {
    width,
    height,
    fps: 8,
    isPlaying: true,
    zoom: 16,
    previewZoom: 6,
    tool: 'pencil',
    color: '#4f9cf9',
    brushAlpha: 100,
    playMode: 'loop',
    rangeStart: 0,
    rangeEnd: null,
    palette: DEFAULT_PALETTE.slice(),
    showGrid: true,
    onionSkin: false,
    mirrorX: false,
    mirrorY: false,
    sheetLayout: null,
    activeFrameIndex: 0,
    activeLayerIndex: 0,
    selection: null,
    clipboard: null,
    frames: [createStarterFrame(width, height)]
  };
}

function normalizeParsed(parsed) {
  const width = clampFrameSize(parsed.width);
  const height = clampFrameSize(parsed.height);
  const frames =
    Array.isArray(parsed.frames) && parsed.frames.length > 0
      ? parsed.frames.map((f) => createFrame(width, height, f.pixels, f.enabled !== false, f.layers))
      : [createStarterFrame(width, height)];
  const activeFrameIndex = clamp(Number(parsed.activeFrameIndex) || 0, 0, frames.length - 1);
  const maxLayer = Math.max(0, frames[activeFrameIndex].layers.length - 1);
  const activeLayerIndex = clamp(Number(parsed.activeLayerIndex) || 0, 0, maxLayer);
  return {
    ...defaultState(),
    width,
    height,
    fps: clamp(Number(parsed.fps) || 8, 1, 24),
    color: typeof parsed.color === 'string' ? parsed.color : '#4f9cf9',
    brushAlpha: clamp(Number(parsed.brushAlpha) || 100, 10, 100),
    playMode: parsed.playMode === 'ping-pong' ? 'ping-pong' : 'loop',
    palette: Array.isArray(parsed.palette) ? parsed.palette : DEFAULT_PALETTE.slice(),
    showGrid: parsed.showGrid !== false,
    onionSkin: Boolean(parsed.onionSkin),
    mirrorX: Boolean(parsed.mirrorX),
    mirrorY: Boolean(parsed.mirrorY),
    sheetLayout: parsed.sheetLayout && typeof parsed.sheetLayout === 'object' ? parsed.sheetLayout : null,
    activeFrameIndex,
    activeLayerIndex,
    selection: null,
    clipboard: null,
    frames
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeParsed(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

export async function hydrateFromIdb() {
  const saved = await idbLoad();
  return saved ? normalizeParsed(saved) : null;
}

export function persistState(s) {
  const payload = {
    width: s.width,
    height: s.height,
    fps: s.fps,
    color: s.color,
    brushAlpha: s.brushAlpha,
    playMode: s.playMode,
    palette: s.palette,
    showGrid: s.showGrid,
    onionSkin: s.onionSkin,
    mirrorX: s.mirrorX,
    mirrorY: s.mirrorY,
    sheetLayout: s.sheetLayout,
    activeFrameIndex: s.activeFrameIndex,
    activeLayerIndex: s.activeLayerIndex,
    frames: s.frames
  };
  idbSave(payload);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore localStorage quota errors; IndexedDB stores larger projects
  }
}

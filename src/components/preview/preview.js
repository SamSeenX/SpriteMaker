import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { clamp } from '../../core/state-helpers.js';
import { drawFrameToContext } from '../../utils/pixel-ops.js';
import { getPlayableIndices, getRangeBounds, stepPlaybackCursor } from '../../utils/playback.js';

export function createPreviewPanel() {
  const el = document.createElement('aside');
  el.className = 'rail rail--right';
  el.innerHTML = `
    <div class="rail-section">
      <div class="section-label">Preview</div>
      <div class="preview-box checkerboard">
        <canvas id="preview-canvas" class="pixel-canvas"></canvas>
      </div>
      <div class="preview-meta mono">
        <span id="preview-frame-label">1 / 1</span>
        <span id="preview-dim-label">16x16</span>
      </div>
    </div>

    <div class="rail-section">
      <div class="section-label">Playback</div>
      <div class="toggle-list">
        <button type="button" class="btn btn--accent" id="btn-play">Pause</button>
        <button type="button" class="btn btn--sm" id="btn-mode">Loop</button>
      </div>
      <label class="range-field">
        <div class="range-head"><span>FPS</span><span class="mono" id="fps-value">8</span></div>
        <input type="range" id="fps-slider" min="1" max="24" value="8" />
      </label>
      <label class="range-field">
        <div class="range-head"><span>Scale</span><span class="mono" id="scale-value">6x</span></div>
        <input type="range" id="scale-slider" min="1" max="16" value="6" />
      </label>
      <div class="range-pair">
        <label class="imp-field">
          <span>From</span>
          <input type="number" class="input mono" id="range-start" min="1" value="1" />
        </label>
        <label class="imp-field">
          <span>To</span>
          <input type="number" class="input mono" id="range-end" min="1" value="1" />
        </label>
      </div>
    </div>
  `;

  const q = (id) => el.querySelector(id);
  const canvas = q('#preview-canvas');
  const frameLabel = q('#preview-frame-label');
  const dimLabel = q('#preview-dim-label');
  const playBtn = q('#btn-play');
  const modeBtn = q('#btn-mode');
  const fpsSlider = q('#fps-slider');
  const fpsValue = q('#fps-value');
  const scaleSlider = q('#scale-slider');
  const scaleValue = q('#scale-value');
  const rangeStartEl = q('#range-start');
  const rangeEndEl = q('#range-end');

  let cursor = 0;
  let dir = 1;
  let rafId = null;
  let lastTime = 0;

  const drawPreview = () => {
    const s = store.get();
    if (s.frames.length === 0) return;
    const playable = getPlayableIndices(s.frames, s.rangeStart, s.rangeEnd);
    let activeIdx = s.activeFrameIndex;
    if (s.isPlaying && playable.length > 0) {
      cursor = clamp(cursor, 0, playable.length - 1);
      activeIdx = playable[cursor];
    }

    const scale = s.previewZoom;
    const w = s.width * scale;
    const h = s.height * scale;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    drawFrameToContext(ctx, s.frames[activeIdx], s.width, s.height, scale, 1);

    frameLabel.textContent = playable.length > 0
      ? `F${activeIdx + 1} (${playable.length} on)`
      : `F${activeIdx + 1} (0 on)`;
    dimLabel.textContent = `${s.width}x${s.height}`;
    bus.emit('preview:frame', activeIdx);
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now) => {
    const s = store.get();
    const playable = getPlayableIndices(s.frames, s.rangeStart, s.rangeEnd);
    if (!s.isPlaying || playable.length <= 1) {
      stopLoop();
      return;
    }
    if (now - lastTime >= 1000 / Math.max(1, s.fps)) {
      lastTime = now;
      const step = stepPlaybackCursor(cursor, playable.length, s.playMode, dir);
      cursor = step.cursor;
      dir = step.dir;
      drawPreview();
    }
    rafId = requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    const s = store.get();
    const playable = getPlayableIndices(s.frames, s.rangeStart, s.rangeEnd);
    if (s.isPlaying && playable.length > 1) {
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  };

  const syncControls = () => {
    const s = store.get();
    const { start, end } = getRangeBounds(s.frames.length, s.rangeStart, s.rangeEnd);
    playBtn.textContent = s.isPlaying ? 'Pause' : 'Play';
    modeBtn.textContent = s.playMode === 'ping-pong' ? 'Bounce' : 'Loop';
    modeBtn.classList.toggle('is-on', s.playMode === 'ping-pong');
    fpsSlider.value = s.fps;
    fpsValue.textContent = String(s.fps);
    scaleSlider.value = s.previewZoom;
    scaleValue.textContent = `${s.previewZoom}x`;
    rangeStartEl.max = String(s.frames.length);
    rangeEndEl.max = String(s.frames.length);
    rangeStartEl.value = String(start + 1);
    rangeEndEl.value = String(end + 1);
    drawPreview();
    ensureLoop();
  };

  playBtn.addEventListener('click', () => store.patch({ isPlaying: !store.get().isPlaying }, 'ui:change'));
  modeBtn.addEventListener('click', () => {
    dir = 1;
    store.patch({ playMode: store.get().playMode === 'ping-pong' ? 'loop' : 'ping-pong' }, 'ui:change');
  });
  fpsSlider.addEventListener('input', () => store.patch({ fps: clamp(Number(fpsSlider.value) || 8, 1, 24) }, 'ui:change'));
  scaleSlider.addEventListener('input', () => store.patch({ previewZoom: clamp(Number(scaleSlider.value) || 4, 1, 16) }, 'ui:change'));

  const updateRange = () => {
    const max = Math.max(0, store.get().frames.length - 1);
    const rs = clamp((Number(rangeStartEl.value) || 1) - 1, 0, max);
    const re = clamp((Number(rangeEndEl.value) || max + 1) - 1, rs, max);
    cursor = 0;
    store.patch({ rangeStart: rs, rangeEnd: re === max ? null : re }, 'ui:change');
  };
  rangeStartEl.addEventListener('change', updateRange);
  rangeEndEl.addEventListener('change', updateRange);

  bus.on('state:change', syncControls);
  bus.on('pixels:live', drawPreview);
  syncControls();

  el._cleanup = stopLoop;
  return el;
}

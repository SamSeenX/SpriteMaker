import { bus } from '../../core/event-bus.js';
import { store } from '../../core/store.js';
import { createFrame } from '../../core/state-helpers.js';
import { drawFrameToContext } from '../../utils/pixel-ops.js';
import { flipFramePixels } from '../../utils/shape-ops.js';

export function createTimeline() {
  const el = document.createElement('section');
  el.className = 'timeline';
  el.setAttribute('aria-label', 'Animation frames timeline');
  el.innerHTML = `
    <div class="timeline__actions">
      <button type="button" class="btn btn--sm" id="frame-prev" title="Previous frame (,)">&lt; ,</button>
      <button type="button" class="btn btn--sm" id="frame-next" title="Next frame (.)">. &gt;</button>
      <button type="button" class="btn btn--sm btn--accent" id="frame-add">+ Frame</button>
      <button type="button" class="btn btn--sm" id="frame-dup">Duplicate</button>
      <button type="button" class="btn btn--sm" id="frame-del">Delete</button>
      <button type="button" class="btn btn--sm" id="frame-left" title="Move frame left">&larr;</button>
      <button type="button" class="btn btn--sm" id="frame-right" title="Move frame right">&rarr;</button>
      <button type="button" class="btn btn--sm" id="frame-flip-x" title="Flip frame horizontally">Flip H</button>
      <button type="button" class="btn btn--sm" id="frame-flip-y" title="Flip frame vertically">Flip V</button>
    </div>
    <div class="timeline__strip" id="frame-strip"></div>
  `;

  const strip = el.querySelector('#frame-strip');
  let thumbCanvases = [];

  const drawThumb = (canvas, frame, w, h) => {
    if (!canvas || !frame) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    drawFrameToContext(ctx, frame, w, h, 1, 1);
  };

  const renderStrip = () => {
    const s = store.get();
    strip.innerHTML = '';
    thumbCanvases = [];

    s.frames.forEach((frame, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `frame-card ${idx === s.activeFrameIndex ? 'is-active' : ''}`;
      card.dataset.index = String(idx);
      card.title = `Frame ${idx + 1}`;

      const thumb = document.createElement('canvas');
      thumb.className = 'frame-thumb checkerboard';
      drawThumb(thumb, frame, s.width, s.height);
      thumbCanvases.push(thumb);

      const label = document.createElement('span');
      label.className = 'frame-index mono';
      label.textContent = String(idx + 1);

      card.appendChild(thumb);
      card.appendChild(label);
      strip.appendChild(card);
    });
  };

  const stepActiveFrame = (delta) => {
    const s = store.get();
    if (s.frames.length <= 1) return;
    const next = (s.activeFrameIndex + delta + s.frames.length) % s.frames.length;
    store.patch({ activeFrameIndex: next }, 'frames:change');
  };

  const flipActive = (axis) => {
    const s = store.get();
    const frame = store.getActiveFrame();
    if (!frame) return;
    store.pushHistory();
    frame.pixels = flipFramePixels(frame.pixels, s.width, s.height, axis);
    store.emitChange('frames:change');
  };

  strip.addEventListener('click', (e) => {
    const card = e.target.closest('.frame-card');
    if (!card) return;
    store.patch({ activeFrameIndex: Number(card.dataset.index) }, 'frames:change');
  });

  el.querySelector('#frame-prev').addEventListener('click', () => stepActiveFrame(-1));
  el.querySelector('#frame-next').addEventListener('click', () => stepActiveFrame(1));
  el.querySelector('#frame-flip-x').addEventListener('click', () => flipActive('x'));
  el.querySelector('#frame-flip-y').addEventListener('click', () => flipActive('y'));

  el.querySelector('#frame-add').addEventListener('click', () => {
    const s = store.get();
    store.pushHistory();
    s.frames.splice(s.activeFrameIndex + 1, 0, createFrame(s.width, s.height));
    s.activeFrameIndex += 1;
    store.emitChange('frames:change');
  });

  el.querySelector('#frame-dup').addEventListener('click', () => {
    const s = store.get();
    const cur = s.frames[s.activeFrameIndex];
    store.pushHistory();
    s.frames.splice(s.activeFrameIndex + 1, 0, createFrame(s.width, s.height, cur.pixels));
    s.activeFrameIndex += 1;
    store.emitChange('frames:change');
  });

  el.querySelector('#frame-del').addEventListener('click', () => {
    const s = store.get();
    if (s.frames.length <= 1) {
      bus.emit('toast', { message: 'Keep at least one frame.' });
      return;
    }
    store.pushHistory();
    s.frames.splice(s.activeFrameIndex, 1);
    s.activeFrameIndex = Math.max(0, Math.min(s.activeFrameIndex, s.frames.length - 1));
    store.emitChange('frames:change');
  });

  const moveFrame = (dir) => {
    const s = store.get();
    const from = s.activeFrameIndex;
    const to = from + dir;
    if (to < 0 || to >= s.frames.length) return;
    store.pushHistory();
    const [item] = s.frames.splice(from, 1);
    s.frames.splice(to, 0, item);
    s.activeFrameIndex = to;
    store.emitChange('frames:change');
  };

  el.querySelector('#frame-left').addEventListener('click', () => moveFrame(-1));
  el.querySelector('#frame-right').addEventListener('click', () => moveFrame(1));

  bus.on('frames:change', renderStrip);
  bus.on('pixels:live', (s) => drawThumb(thumbCanvases[s.activeFrameIndex], s.frames[s.activeFrameIndex], s.width, s.height));
  bus.on('preview:frame', (idx) => {
    strip.querySelectorAll('.frame-card').forEach((card, i) => card.classList.toggle('is-playing', i === idx));
  });
  renderStrip();
  return el;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOptimalGrid, resolveExportLayout } from '../src/utils/sheet-layout.js';
import { floodFill, hexWithAlpha, shiftPixels } from '../src/utils/pixel-ops.js';
import { flipFramePixels, getLinePixels, getRectPixels, getCirclePixels } from '../src/utils/shape-ops.js';
import { getPlayableIndices, stepPlaybackCursor } from '../src/utils/playback.js';
import { compositeFramePixels, ensureFrameLayers } from '../src/utils/composite.js';
import {
  clearSelectionPixels,
  copySelection,
  createBoxMask,
  createLassoMask,
  movePixelsByOffset,
  pasteClipboard
} from '../src/utils/selection.js';

test('computeOptimalGrid avoids single strip for 4+ frames', () => {
  const g8 = computeOptimalGrid(8, 16, 16);
  assert.equal(g8.cols, 3);
  assert.equal(g8.rows, 3);

  const g6 = computeOptimalGrid(6, 16, 16);
  assert.equal(g6.cols, 2);
  assert.equal(g6.rows, 3);

  const g1 = computeOptimalGrid(1, 16, 16);
  assert.equal(g1.cols, 1);
  assert.equal(g1.rows, 1);
});

test('resolveExportLayout preserves original imported grid and spacing', () => {
  const saved = {
    cols: 2, rows: 4, offsetX: 2, offsetY: 1, spacingX: 4, spacingY: 2,
    frameW: 16, frameH: 24, sheetW: 40, sheetH: 104
  };
  const out = resolveExportLayout(8, 16, 24, saved);
  assert.equal(out.isOriginal, true);
  assert.equal(out.cols, 2);
  assert.equal(out.rows, 4);
  assert.equal(out.sheetW, 40);
  assert.equal(out.sheetH, 104);

  const expanded = resolveExportLayout(10, 16, 24, saved);
  assert.equal(expanded.rows, 5);
});

test('floodFill fills connected region cleanly', () => {
  const px = ['', '', '', '', '', '', '', '', ''];
  assert.equal(floodFill(px, 3, 3, 1, 1, '#ff0000'), true);
  assert.equal(px.every((c) => c === '#ff0000'), true);
  assert.equal(floodFill(px, 3, 3, 1, 1, '#ff0000'), false);
});

test('hexWithAlpha preserves 100% hex and formats partial opacity as rgba', () => {
  assert.equal(hexWithAlpha('#4f9cf9', 100), '#4f9cf9');
  assert.equal(hexWithAlpha('#000000', 50), 'rgba(0,0,0,0.5)');
});

test('shiftPixels and flipFramePixels transform pixels cleanly', () => {
  const px = ['#111111', '', '', ''];
  assert.deepEqual(shiftPixels(px, 2, 2, 1, 0), ['', '#111111', '', '']);
  assert.deepEqual(flipFramePixels(px, 2, 2, 'x'), ['', '#111111', '', '']);
  assert.deepEqual(flipFramePixels(px, 2, 2, 'y'), ['', '', '#111111', '']);
});

test('shape generators return expected endpoints', () => {
  const line = getLinePixels(0, 0, 3, 3);
  assert.equal(line.length, 4);
  assert.deepEqual(line[0], { x: 0, y: 0 });
  assert.deepEqual(line[3], { x: 3, y: 3 });

  const rect = getRectPixels(0, 0, 2, 2);
  assert.equal(rect.length, 8);

  const circle = getCirclePixels(0, 0, 4, 4);
  assert.ok(circle.length >= 8);
});

test('getPlayableIndices filters disabled frames and respects range', () => {
  const frames = [
    { enabled: true }, { enabled: false }, { enabled: true }, { enabled: true }
  ];
  assert.deepEqual(getPlayableIndices(frames, 0, null), [0, 2, 3]);
  assert.deepEqual(getPlayableIndices(frames, 0, 1), [0]);
  assert.deepEqual(stepPlaybackCursor(2, 3, 'loop', 1), { cursor: 0, dir: 1 });
  assert.deepEqual(stepPlaybackCursor(1, 3, 'ping-pong', 1), { cursor: 2, dir: -1 });
});

test('compositeFramePixels merges visible layers and migrates legacy frames', () => {
  const migrated = ensureFrameLayers({ pixels: ['#111111', '', '', ''] }, 2, 2);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].pixels[0], '#111111');

  const frame = {
    layers: [
      { visible: true, pixels: ['#111111', '#222222', '', ''] },
      { visible: true, pixels: ['', '', '#333333', ''] },
      { visible: false, pixels: ['#ff0000', '', '', ''] }
    ]
  };
  assert.deepEqual(compositeFramePixels(frame, 2, 2), ['#111111', '#222222', '#333333', '']);
});

test('box/lasso selection, copy, cut, paste, and move work cleanly', () => {
  const box = createBoxMask(4, 4, 1, 1, 2, 2);
  assert.equal(box[1 * 4 + 1], 1);
  assert.equal(box[0], 0);

  const lasso = createLassoMask(5, 5, [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 3 }, { x: 1, y: 3 }]);
  assert.equal(lasso[2 * 5 + 2], 1);

  const px = new Array(16).fill('');
  px[1 * 4 + 1] = '#4f9cf9';
  const clip = copySelection(px, box, 4, 4);
  assert.equal(clip.cells.length, 1);

  const cleared = clearSelectionPixels(px, box);
  assert.equal(cleared[1 * 4 + 1], '');

  const pasted = pasteClipboard(cleared, clip, 4, 4, 2, 2);
  assert.equal(pasted.pixels[2 * 4 + 2], '#4f9cf9');

  const moved = movePixelsByOffset(pasted.pixels, pasted.mask, 4, 4, 1, 0);
  assert.equal(moved.pixels[2 * 4 + 2], '');
  assert.equal(moved.pixels[2 * 4 + 3], '#4f9cf9');
});

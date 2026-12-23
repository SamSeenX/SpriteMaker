import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOptimalGrid, resolveExportLayout } from '../src/utils/sheet-layout.js';
import { floodFill, hexWithAlpha, shiftPixels } from '../src/utils/pixel-ops.js';
import { flipFramePixels, getLinePixels, getRectPixels, getCirclePixels } from '../src/utils/shape-ops.js';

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

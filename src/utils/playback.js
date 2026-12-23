import { clamp } from '../core/state-helpers.js';

export function getRangeBounds(framesLength, rangeStart, rangeEnd) {
  const max = Math.max(0, framesLength - 1);
  const start = clamp(Number(rangeStart) || 0, 0, max);
  const end = rangeEnd === null || rangeEnd === undefined ? max : clamp(Number(rangeEnd), start, max);
  return { start, end };
}

export function getPlayableIndices(frames, rangeStart, rangeEnd) {
  const { start, end } = getRangeBounds(frames.length, rangeStart, rangeEnd);
  const list = [];
  for (let i = start; i <= end; i++) {
    if (frames[i] && frames[i].enabled !== false) {
      list.push(i);
    }
  }
  return list;
}

export function stepPlaybackCursor(cursor, length, mode = 'loop', dir = 1) {
  if (length <= 1) return { cursor: 0, dir: 1 };
  if (mode === 'ping-pong') {
    let next = cursor + dir;
    let nextDir = dir;
    if (next >= length - 1) {
      next = length - 1;
      nextDir = -1;
    } else if (next <= 0) {
      next = 0;
      nextDir = 1;
    }
    return { cursor: next, dir: nextDir };
  }
  return { cursor: (cursor + 1) % length, dir: 1 };
}

const COMMON_SIZES = [16, 32, 24, 64, 48, 8, 12, 20, 96, 128];

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function suggestedFps(frameCount) {
  if (frameCount <= 2) return 4;
  if (frameCount <= 6) return 8;
  if (frameCount <= 12) return 10;
  return 12;
}

function findOccupiedRuns(flags) {
  const runs = [];
  let start = -1;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] && start === -1) {
      start = i;
    } else if (!flags[i] && start !== -1) {
      runs.push({ start, end: i - 1, size: i - start });
      start = -1;
    }
  }
  if (start !== -1) {
    runs.push({ start, end: flags.length - 1, size: flags.length - start });
  }
  return runs;
}

function median(nums) {
  if (nums.length === 0) return 0;
  const sorted = nums.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function detectByGutters(imgData, w, h) {
  const data = imgData.data;
  const colHasPx = new Array(w).fill(false);
  const rowHasPx = new Array(h).fill(false);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 16) {
        colHasPx[x] = true;
        rowHasPx[y] = true;
      }
    }
  }

  const colRuns = findOccupiedRuns(colHasPx);
  const rowRuns = findOccupiedRuns(rowHasPx);
  const hasMultiple = colRuns.length >= 2 || rowRuns.length >= 2;
  if (!hasMultiple || colRuns.length > 64 || rowRuns.length > 32) {
    return null;
  }

  const frameW = Math.max(...colRuns.map((r) => r.size));
  const frameH = Math.max(...rowRuns.map((r) => r.size));

  const spacingXList = [];
  for (let i = 1; i < colRuns.length; i++) {
    const gap = colRuns[i].start - colRuns[i - 1].start - frameW;
    if (gap >= 0) spacingXList.push(gap);
  }
  const spacingYList = [];
  for (let i = 1; i < rowRuns.length; i++) {
    const gap = rowRuns[i].start - rowRuns[i - 1].start - frameH;
    if (gap >= 0) spacingYList.push(gap);
  }

  const offsetX = colRuns[0].start;
  const offsetY = rowRuns[0].start;
  const spacingX = Math.max(0, median(spacingXList));
  const spacingY = Math.max(0, median(spacingYList));
  const cols = colRuns.length;
  const rows = rowRuns.length;
  const frameCount = cols * rows;

  return {
    frameW,
    frameH,
    cols,
    rows,
    offsetX,
    offsetY,
    spacingX,
    spacingY,
    fps: suggestedFps(frameCount),
    frameCount,
    method: 'gutters',
    reason: `Auto-detected transparent gutters (${cols}x${rows} frames)`
  };
}

function detectByDivisors(w, h) {
  const g = gcd(w, h);
  if (g >= 8 && g <= 128 && (w / g > 1 || h / g > 1)) {
    const cols = w / g;
    const rows = h / g;
    if (cols * rows <= 64) {
      return {
        frameW: g,
        frameH: g,
        cols,
        rows,
        offsetX: 0,
        offsetY: 0,
        spacingX: 0,
        spacingY: 0,
        fps: suggestedFps(cols * rows),
        frameCount: cols * rows,
        method: 'gcd',
        reason: `Auto-detected square grid via dimensions (${cols}x${rows} frames)`
      };
    }
  }

  for (const size of COMMON_SIZES) {
    if (w % size === 0 && h % size === 0) {
      const cols = w / size;
      const rows = h / size;
      const count = cols * rows;
      if (count >= 1 && count <= 64) {
        return {
          frameW: size,
          frameH: size,
          cols,
          rows,
          offsetX: 0,
          offsetY: 0,
          spacingX: 0,
          spacingY: 0,
          fps: suggestedFps(count),
          frameCount: count,
          method: 'common',
          reason: `Matched common ${size}x${size} grid (${cols}x${rows} frames)`
        };
      }
    }
  }

  const fw = Math.min(w, 128);
  const fh = Math.min(h, 128);
  return {
    frameW: fw,
    frameH: fh,
    cols: Math.max(1, Math.floor(w / fw)),
    rows: Math.max(1, Math.floor(h / fh)),
    offsetX: 0,
    offsetY: 0,
    spacingX: 0,
    spacingY: 0,
    fps: 8,
    frameCount: 1,
    method: 'single',
    reason: 'No repeating grid detected, defaulting to single frame'
  };
}

export function detectSpriteSheet(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);

  const gutterResult = detectByGutters(imgData, w, h);
  if (gutterResult) return gutterResult;

  return detectByDivisors(w, h);
}

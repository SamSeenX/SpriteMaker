export function computeOptimalGrid(count, frameW, frameH) {
  const n = Math.max(1, count);
  if (n === 1) {
    return {
      cols: 1,
      rows: 1,
      offsetX: 0,
      offsetY: 0,
      spacingX: 0,
      spacingY: 0,
      sheetW: frameW,
      sheetH: frameH
    };
  }

  let best = { cols: n, rows: 1, score: Infinity };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const totalW = cols * frameW;
    const totalH = rows * frameH;
    const ratio = Math.max(totalW, totalH) / Math.max(1, Math.min(totalW, totalH));
    const waste = cols * rows - n;
    const wastePenalty = waste * 0.45;
    const ratioPenalty = (ratio - 1) * 1.6;
    const singleStripPenalty = n >= 4 && (cols === 1 || rows === 1) ? 1.5 : 0;
    const score = ratioPenalty + wastePenalty + singleStripPenalty;

    if (score < best.score) {
      best = { cols, rows, score };
    }
  }

  return {
    cols: best.cols,
    rows: best.rows,
    offsetX: 0,
    offsetY: 0,
    spacingX: 0,
    spacingY: 0,
    sheetW: best.cols * frameW,
    sheetH: best.rows * frameH
  };
}

export function resolveExportLayout(frameCount, frameW, frameH, savedLayout) {
  const validSaved =
    savedLayout &&
    Number(savedLayout.cols) >= 1 &&
    savedLayout.frameW === frameW &&
    savedLayout.frameH === frameH;

  if (!validSaved) {
    return {
      ...computeOptimalGrid(frameCount, frameW, frameH),
      isOriginal: false
    };
  }

  const cols = Math.max(1, Math.round(Number(savedLayout.cols)));
  const ox = Math.max(0, Math.round(Number(savedLayout.offsetX) || 0));
  const oy = Math.max(0, Math.round(Number(savedLayout.offsetY) || 0));
  const sx = Math.max(0, Math.round(Number(savedLayout.spacingX) || 0));
  const sy = Math.max(0, Math.round(Number(savedLayout.spacingY) || 0));
  const neededRows = Math.max(1, Math.ceil(frameCount / cols));
  const savedRows = Math.max(1, Math.round(Number(savedLayout.rows) || neededRows));
  const rows = Math.max(savedRows, neededRows);

  const minW = ox + cols * frameW + (cols - 1) * sx;
  const minH = oy + rows * frameH + (rows - 1) * sy;
  const sheetW = Math.max(minW, Math.round(Number(savedLayout.sheetW) || minW));
  const sheetH =
    rows === savedRows
      ? Math.max(minH, Math.round(Number(savedLayout.sheetH) || minH))
      : minH;

  return {
    cols,
    rows,
    offsetX: ox,
    offsetY: oy,
    spacingX: sx,
    spacingY: sy,
    sheetW,
    sheetH,
    isOriginal: true
  };
}

export function createGovernor() {
  let sum = 0, n = 0;
  const g = { scale: 1, low: false, frame(ms) {
    sum += ms; if (++n < 30) return false;
    const avg = sum / n, before = g.scale; sum = n = 0;
    if (avg > 36) { if (g.scale <= .5) g.low = true; g.scale = Math.max(.5, Math.round((g.scale - .1) * 100) / 100); }
    else if (avg < 20) g.scale = Math.min(1, Math.round((g.scale + .05) * 100) / 100);
    return before !== g.scale;
  } };
  return g;
}

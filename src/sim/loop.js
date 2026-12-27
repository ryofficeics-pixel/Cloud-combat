// fixed-step accumulator; after a long pause the backlog is dropped, not replayed
export function advance(acc, elapsed, step = 1 / 60) {
  const total = acc + elapsed, due = Math.floor(total / step + 1e-9);
  return due > 5 ? { steps: 5, acc: 0 } : { steps: due, acc: total - due * step };
}

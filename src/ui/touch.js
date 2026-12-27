import { clamp } from '../sim/math.js';
const RADIUS = 60;
// pure multi-touch state: left half is a floating stick, buttons are circles
export function createTouch(layout) {
  const pointers = new Map();
  const hit = (x, y) => Object.entries(layout.buttons).find(([, b]) => Math.hypot(x - b.x, y - b.y) <= b.r)?.[0];
  return {
    layout,
    pointers,
    down(id, x, y) {
      const button = hit(x, y);
      if (button) pointers.set(id, { button, on: true, x, y });
      else if (x < layout.width / 2) pointers.set(id, { stick: true, x0: x, y0: y, x, y });
    },
    move(id, x, y) { const p = pointers.get(id); if (!p) return; p.x = x; p.y = y; if (p.button) p.on = hit(x, y) === p.button; },
    up(id) { pointers.delete(id); },
    cancel(id) { pointers.delete(id); },
    reset() { pointers.clear(); },
    input() {
      const i = { pitch: 0, turn: 0, throttle: .55, gun: false, missile: false, flare: false };
      for (const p of pointers.values()) {
        if (p.stick) { i.turn = clamp((p.x - p.x0) / RADIUS, -1, 1); i.pitch = clamp((p.y - p.y0) / RADIUS, -1, 1); }
        else if (p.on) { if (p.button === 'boost') i.throttle = 1; else if (p.button === 'brake') i.throttle = 0; else i[p.button] = true; }
      }
      return i;
    },
  };
}

// DOM side of the touch controls: button positions, pointer events, stick drawing
const BUTTONS = [['boost', 'BOOST'], ['brake', 'BRAKE'], ['gun', 'GUN'], ['missile', 'MSL'], ['flare', 'FLARE']];
export function bindControls(touch, root) {
  const make = cls => { const el = document.createElement('div'); el.className = cls; root.append(el); return el; };
  const els = Object.fromEntries(BUTTONS.map(([id, label]) => { const el = make('btn'); el.textContent = label; return [id, el]; }));
  const base = make('stick'), knob = make('knob');
  const on = (type, fn) => root.addEventListener(type, e => { e.preventDefault(); fn(e); });
  on('pointerdown', e => { root.setPointerCapture?.(e.pointerId); touch.down(e.pointerId, e.clientX, e.clientY); });
  on('pointermove', e => touch.move(e.pointerId, e.clientX, e.clientY));
  on('pointerup', e => touch.up(e.pointerId));
  on('pointercancel', e => touch.cancel(e.pointerId));
  on('lostpointercapture', e => touch.cancel(e.pointerId));
  on('contextmenu', () => {});
  const place = (el, x, y, d) => Object.assign(el.style, { left: `${x - d / 2}px`, top: `${y - d / 2}px`, width: `${d}px`, height: `${d}px` });
  return {
    layout(width, height) {
      const r = Math.max(28, Math.min(44, height * .1));
      const buttons = {
        gun: { x: width - r * 1.5, y: height - r * 1.5, r: r * 1.15 }, missile: { x: width - r * 4, y: height - r * 1.3, r },
        flare: { x: width - r * 1.3, y: height - r * 4, r: r * .9 }, boost: { x: width - r * 3.8, y: height - r * 3.6, r: r * .85 }, brake: { x: width - r * 6.1, y: height - r * 1.1, r: r * .8 },
      };
      Object.assign(touch.layout, { width, height, buttons });
      for (const [id, b] of Object.entries(buttons)) place(els[id], b.x, b.y, b.r * 2);
    },
    draw() {
      const stick = [...touch.pointers.values()].find(p => p.stick);
      base.hidden = knob.hidden = !stick;
      if (stick) { const clamp = v => Math.max(-60, Math.min(60, v)); place(base, stick.x0, stick.y0, 120); place(knob, stick.x0 + clamp(stick.x - stick.x0), stick.y0 + clamp(stick.y - stick.y0), 52); }
      const held = new Set([...touch.pointers.values()].filter(p => p.on).map(p => p.button));
      for (const [id, el] of Object.entries(els)) el.classList.toggle('on', held.has(id));
    },
  };
}

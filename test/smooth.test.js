import test from 'node:test'; import assert from 'node:assert/strict';
import { createJet, stepFlight, idle } from '../src/sim/flight.js';
import { advance } from '../src/sim/loop.js';
import { createChaseCamera } from '../src/view/camera.js';
import { createSmoother } from '../src/view/smooth.js';
// distance camera -> drawn jet, per rendered frame, for a given screen timing
function gaps(frameTime, smooth) {
  const jet = createJet(), chase = createChaseCamera(), s = createSmoother(), out = []; let acc = 0;
  for (let n = 0; n < 400; n++) {
    const dt = frameTime(n), a = advance(acc, dt); acc = a.acc;
    for (let i = 0; i < a.steps; i++) { s.capture([jet]); stepFlight(jet, idle(), 1 / 60); }
    const restore = smooth ? s.apply([jet], acc * 60) : () => {};
    chase.update(jet, dt, n * dt);
    if (n > 200) out.push(chase.camera.position.distanceTo(jet.pos));
    restore();
  }
  return Math.max(...out) - Math.min(...out);
}
for (const [name, f] of [['120 Hz', () => 1 / 120], ['90 Hz', () => 1 / 90], ['uneven 60 Hz', n => (n % 2 ? .012 : .0213)], ['30 fps', n => (n % 2 ? .030 : .036)]])
  test(`jet holds still on screen: ${name}`, () => { const g = gaps(f, true); assert.ok(g < .15, `gap varies ${g.toFixed(2)} m`); });
test('drawing does not change the sim', () => {
  const jet = createJet(), s = createSmoother(); s.capture([jet]); stepFlight(jet, idle(), 1 / 60);
  const x = jet.pos.x; const restore = s.apply([jet], .5); assert.ok(jet.pos.x < x); restore(); assert.equal(jet.pos.x, x);
});

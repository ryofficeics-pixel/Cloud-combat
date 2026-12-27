import test from 'node:test'; import assert from 'node:assert/strict';
import { createJet, stepFlight, idle } from '../src/sim/flight.js';
import { height, centre } from '../src/sim/terrain.js';
const fly = (j, input, s) => { for (let i = 0; i < s * 60; i++) stepFlight(j, input, 1 / 60); return j; };
test('speed stays within 90..320', () => {
  assert.ok(fly(createJet(), { ...idle(), throttle: 1 }, 20).speed <= 320);
  assert.ok(fly(createJet(), { ...idle(), throttle: 0 }, 20).speed >= 90);
});
test('no input levels out within 2 s', () => {
  const j = fly(createJet(), { ...idle(), turn: 1, pitch: 1 }, 1); fly(j, idle(), 2);
  assert.ok(Math.abs(j.roll) < .02 && Math.abs(j.pitch) < .02);
});
test('ground kills', () => {
  const j = createJet({ x: 30000, z: centre(30000) + 400 }); j.pos.y = height(j.pos.x, j.pos.z) - 1; stepFlight(j, idle(), 1 / 60);
  assert.equal(j.alive, false);
});
test('water kills', () => { const j = createJet({ x: 8000 }); j.pos.y = -1; stepFlight(j, idle(), 1 / 60); assert.equal(j.alive, false); });
test('turning back is overridden', () => {
  const j = createJet(); fly(j, { ...idle(), turn: 1 }, 12);
  assert.ok(Math.cos(j.yaw) > -.5);
});
test('the canyon can be flown by steering along it', () => {
  const j = createJet({ x: 25000, y: 120 });
  while (j.pos.x < 37000 && j.alive) {
    const ahead = j.pos.x + 260, want = Math.atan2(centre(ahead) - j.pos.z, ahead - j.pos.x);
    stepFlight(j, { ...idle(), turn: Math.max(-1, Math.min(1, (want - j.yaw) * 3)), pitch: Math.max(-1, Math.min(1, (120 - j.pos.y) / 80)) }, 1 / 60);
  }
  assert.ok(j.alive, `crashed at x=${Math.round(j.pos.x)} off=${Math.round(j.pos.z - centre(j.pos.x))} y=${Math.round(j.pos.y)}`);
});

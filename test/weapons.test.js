import test from 'node:test'; import assert from 'node:assert/strict';
import { createArsenal, stepLock, stepGun, launch, stepMissiles, dropFlare } from '../src/sim/weapons.js';
import { createJet, idle } from '../src/sim/flight.js';
const me = () => createJet({ x: 1000, y: 700, z: 0 });
const foe = (dx, dz = 0) => createJet({ x: 1000 + dx, y: 700, z: dz });
const run = (s, fn) => { for (let i = 0; i < s * 60; i++) fn(1 / 60); };
test('lock completes after 1.2 s in the cone and resets outside it', () => {
  const a = createArsenal(), p = me(), b = foe(600);
  run(1.0, dt => stepLock(a, p, [b], dt)); assert.ok(a.lockProgress < 1);
  run(.3, dt => stepLock(a, p, [b], dt)); assert.equal(a.lockProgress, 1);
  b.pos.z = 900; stepLock(a, p, [b], 1 / 60); assert.equal(a.lockProgress, 0);
});
test('eight missiles, no more', () => { const a = createArsenal(), list = []; for (let i = 0; i < 12; i++) launch(a, me(), null, list); assert.equal(list.length, 8); assert.equal(a.missiles, 0); });
test('a guided missile reaches its target', () => {
  const p = me(), b = foe(700, 80), list = []; launch(createArsenal(), p, b, list);
  const events = []; run(5, dt => events.push(...stepMissiles(list, dt)));
  assert.ok(events.some(e => e.type === 'hit' && e.target === b)); assert.equal(list.length, 0);
});
test('flare in the last 1.5 s breaks tracking, an early one does not', () => {
  const b = me(), p = foe(-900), list = []; launch(createArsenal(), p, b, list);
  assert.equal(dropFlare(createArsenal(), b, list), true); assert.equal(list[0].target, b);
  list[0].pos = { x: b.pos.x - 300, y: b.pos.y, z: b.pos.z }; dropFlare(createArsenal(), b, list); assert.equal(list[0].target, null);
});
test('four flare charges', () => { const a = createArsenal(); let n = 0; for (let i = 0; i < 9; i++) n += dropFlare(a, me(), []); assert.equal(n, 4); });
test('gun overheats then recovers', () => {
  const a = createArsenal(), p = me(), held = { ...idle(), gun: true };
  run(4, dt => stepGun(a, p, held.gun, [], dt)); assert.equal(a.overheated, true);
  run(3, dt => stepGun(a, p, false, [], dt)); assert.equal(a.overheated, false);
});
test('gun damages a target dead ahead', () => { const b = foe(400); const a = createArsenal(); run(.5, dt => stepGun(a, me(), true, [b], dt)); assert.ok(b.health < 100); });

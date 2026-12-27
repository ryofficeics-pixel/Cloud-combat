import test from 'node:test'; import assert from 'node:assert/strict';
import { height, centre, zoneAt } from '../src/sim/terrain.js';
test('open sea at the start, land walls later', () => {
  assert.ok(height(8000, centre(8000)) < 0);
  assert.ok(height(30000, centre(30000) + 400) > 150);
});
test('canyon floor is flyable', () => { for (let x = 27000; x < 35000; x += 100) assert.ok(height(x, centre(x)) < 40, `x=${x}`); });
test('zones in order', () => assert.deepEqual([0, 8000, 20000, 30000, 40000, 50000].map(zoneAt), ['clouds', 'ocean', 'forest', 'canyon', 'snow', 'finale']));

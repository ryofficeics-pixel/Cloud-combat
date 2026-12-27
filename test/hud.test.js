import test from 'node:test'; import assert from 'node:assert/strict';
import { project, radarPoint } from '../src/ui/hud.js';
import { grade } from '../src/ui/screens.js';
const identity = { matrixWorldInverse: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] }, fov: 90, aspect: 2 };
test('ahead is on screen at the centre', () => { const p = project({ x: 0, y: 0, z: -10 }, identity, 800, 400); assert.deepEqual([p.onScreen, p.x, p.y], [true, 400, 200]); });
test('behind is off screen with an edge angle', () => { const p = project({ x: 5, y: 0, z: 10 }, identity, 800, 400); assert.equal(p.onScreen, false); assert.ok(Math.abs(p.angle) < .01, 'points right'); });
test('radar is heading-up and clamped', () => {
  const me = { pos: { x: 0, z: 0 }, yaw: 0 };
  const a = radarPoint(me, { x: 1000, z: 0 }, 2000), b = radarPoint(me, { x: 0, z: 9000 }, 2000);
  assert.ok(a.y < -.49 && Math.abs(a.x) < 1e-9); assert.ok(Math.abs(b.x - 1) < 1e-9);
});
test('grade boundaries', () => { assert.deepEqual([grade(150, 0), grade(150, 3), grade(260, 3), grade(400, 20)], ['S', 'A', 'B', 'C']); });

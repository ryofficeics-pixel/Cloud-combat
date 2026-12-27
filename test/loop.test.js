import test from 'node:test'; import assert from 'node:assert/strict';
import { advance } from '../src/sim/loop.js';
import { createGovernor } from '../src/view/quality.js';
test('long pause does not jump', () => assert.ok(advance(0, 5).steps <= 5));
test('accumulates fractions', () => { const a = advance(0, 1 / 120); assert.equal(a.steps, 0); assert.equal(advance(a.acc, 1 / 120).steps, 1); });
test('slow frames lower resolution, never below 0.5', () => { const g = createGovernor(); for (let i = 0; i < 900; i++) g.frame(60); assert.equal(g.scale, .5); assert.equal(g.low, true); });
test('fast frames keep full resolution', () => { const g = createGovernor(); for (let i = 0; i < 900; i++) g.frame(14); assert.equal(g.scale, 1); assert.equal(g.low, false); });

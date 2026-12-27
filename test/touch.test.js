import test from 'node:test'; import assert from 'node:assert/strict';
import { createTouch } from '../src/ui/touch.js';
const L = { width: 800, height: 400, buttons: { gun: { x: 720, y: 320, r: 45 } } };
test('stick: drag right turns, drag down climbs', () => { const t = createTouch(L); t.down(1, 150, 250); t.move(1, 250, 310); const i = t.input(); assert.equal(i.turn, 1); assert.ok(i.pitch > .9); });
test('two thumbs are independent', () => { const t = createTouch(L); t.down(1, 150, 250); t.down(2, 720, 320); t.move(1, 250, 250); assert.ok(t.input().gun); assert.equal(t.input().turn, 1); t.up(2); assert.ok(!t.input().gun); assert.equal(t.input().turn, 1); });
test('sliding off a button releases it', () => { const t = createTouch(L); t.down(2, 720, 320); t.move(2, 600, 320); assert.ok(!t.input().gun); });
test('cancel zeroes stick and buttons', () => { const t = createTouch(L); t.down(1, 150, 250); t.move(1, 250, 310); t.down(2, 720, 320); t.cancel(1); t.cancel(2); const i = t.input(); assert.deepEqual([i.turn, i.pitch, i.gun], [0, 0, false]); });

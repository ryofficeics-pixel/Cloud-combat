import test from 'node:test'; import assert from 'node:assert/strict';
import { createBrain, think } from '../src/sim/ai.js';
import { createJet, stepFlight } from '../src/sim/flight.js';
for (const [name, x] of [['canyon', 27000], ['forest', 18000], ['snow', 40000]]) test(`bandits do not hit terrain: ${name}, 60 s`, () => {
  for (let n = 0; n < 3; n++) {
    const b = createJet({ x, y: 200 }), p = createJet({ x: x + 400, y: 160 }), brain = createBrain(n);
    for (let i = 0; i < 3600; i++) { stepFlight(p, think(createBrain(9), p, b, 1 / 60), 1 / 60); p.alive = true; stepFlight(b, think(brain, b, p, 1 / 60), 1 / 60); assert.ok(b.alive, `bandit ${n} crashed at t=${(i / 60).toFixed(1)} x=${Math.round(b.pos.x)}`); }
  }
});

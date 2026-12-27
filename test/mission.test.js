import test from 'node:test'; import assert from 'node:assert/strict';
import { createCombat, stepCombat } from '../src/sim/mission.js';
import { createBrain, think } from '../src/sim/ai.js';
import { idle } from '../src/sim/flight.js';
const step = (s, input = idle()) => stepCombat(s, input, 1 / 60);
test('starts with full loadout and three bandits', () => { const s = createCombat('normal'); assert.deepEqual([s.player.health, s.arsenal.missiles, s.arsenal.flares, s.bandits.length, s.status], [100, 8, 4, 3, 'playing']); });
test('three kills wins', () => { const s = createCombat('normal'); s.bandits.forEach(b => { b.jet.health = 0; }); step(s); assert.equal(s.status, 'won'); });
test('no health loses', () => { const s = createCombat('normal'); s.player.health = 0; step(s); assert.equal(s.status, 'lost'); });
test('nothing moves after the end', () => { const s = createCombat('normal'); s.player.health = 0; step(s); const x = s.player.pos.x; step(s); assert.equal(s.player.pos.x, x); });
test('a bot that fights can win', () => {
  const s = createCombat('normal'), bot = createBrain(9);
  for (let i = 0; i < 60 * 600 && s.status === 'playing'; i++) {
    const target = s.bandits.filter(b => b.jet.alive).map(b => b.jet).sort((a, b) => Math.hypot(a.pos.x - s.player.pos.x, a.pos.z - s.player.pos.z) - Math.hypot(b.pos.x - s.player.pos.x, b.pos.z - s.player.pos.z))[0];
    const input = think(bot, s.player, target, 1 / 60);
    input.gun = true; input.missile = s.arsenal.lockProgress >= 1 && i % 90 === 0; input.flare = i % 30 === 0 && s.missiles.some(m => m.target === s.player && Math.hypot(m.pos.x - s.player.pos.x, m.pos.y - s.player.pos.y, m.pos.z - s.player.pos.z) < 350);
    step(s, input);
  }
  assert.equal(s.status, 'won', `status ${s.status} hp ${s.player.health} kills ${s.kills} t ${Math.round(s.time)}`);
});
test('a pilot who does nothing loses', () => { const s = createCombat('hard'); for (let i = 0; i < 60 * 600 && s.status === 'playing'; i++) step(s); assert.equal(s.status, 'lost'); });
test('the winner keeps flying after the last kill', () => { const s = createCombat('normal'); s.bandits.forEach(b => { b.jet.health = 0; }); step(s); const x = s.player.pos.x; step(s); assert.ok(s.player.pos.x > x); });
test('bandits start far apart and stay spread', () => {
  const s = createCombat('normal');
  const closest = () => Math.min(...[[0, 1], [0, 2], [1, 2]].map(([a, b]) => Math.hypot(s.bandits[a].jet.pos.x - s.bandits[b].jet.pos.x, s.bandits[a].jet.pos.z - s.bandits[b].jet.pos.z)));
  assert.ok(closest() >= 700, `start ${closest().toFixed(0)} m`);
  for (const b of s.bandits) assert.ok(b.jet.pos.x - s.player.pos.x >= 1000);
  for (let i = 0; i < 60 * 8; i++) step(s);
  assert.ok(closest() >= 400, `after 8 s ${closest().toFixed(0)} m`);
});

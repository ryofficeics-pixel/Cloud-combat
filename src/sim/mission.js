import { createJet, stepFlight, forward } from './flight.js';
import { zoneAt, height, centre } from './terrain.js';
import { createBrain, think } from './ai.js';
import { createArsenal, stepLock, stepGun, launch, stepMissiles, dropFlare, angleTo, sub, length } from './weapons.js';

export const DIFFICULTY = {
  normal: { gunDamage: 1.5, missileDamage: 30, every: 16, assist: .07 },
  hard: { gunDamage: 3, missileDamage: 45, every: 9, assist: .045 },
};
const ACE = { clouds: -1, ocean: 0, forest: 0, canyon: 1, snow: 2, finale: -1 };

export function createCombat(difficulty = 'normal', startX = 0) {
  const player = createJet({ x: startX, y: startX > 15000 ? 260 : 700 });
  const bandits = [0, 1, 2].map(i => ({
    jet: createJet({ x: startX + [1500, 1200, 1800][i], y: player.pos.y + 90 * (i - 1), z: centre(startX) + (i - 1) * (zoneAt(startX) === 'canyon' ? 40 : 800) }),
    brain: createBrain(i), arsenal: createArsenal(), wait: 8 + i * 5, dead: false,
  }));
  return { difficulty, rules: DIFFICULTY[difficulty], player, bandits, arsenal: createArsenal(), missiles: [], status: 'playing', zone: zoneAt(startX), time: 0, kills: 0, hits: 0, held: {} };
}
const aggressor = s => {
  const alive = s.bandits.filter(b => b.jet.alive);
  return alive.find(b => b.brain.id === ACE[s.zone]) || alive[0];
};
function hurt(s, amount, events) { s.player.health = Math.max(0, s.player.health - amount); s.hits++; events.push({ type: 'damage', amount }); }

export function stepCombat(s, input, dt) {
  const events = [];
  if (s.status !== 'playing') { if (s.status === 'won') { stepFlight(s.player, { ...input, turn: 0, pitch: .15 }, dt); s.player.alive = true; } return events; }
  const p = s.player, targets = s.bandits.map(b => b.jet);
  const pressed = key => { const was = s.held[key]; s.held[key] = input[key]; return input[key] && !was; };
  s.time += dt; s.zone = zoneAt(p.pos.x);
  if (p.health > 0) stepFlight(p, input, dt);

  if (p.alive) {
    stepLock(s.arsenal, p, targets, dt);
    events.push(...stepGun(s.arsenal, p, input.gun, targets, dt, { assist: s.rules.assist }));
    if (pressed('missile') && launch(s.arsenal, p, s.arsenal.lockProgress >= 1 ? s.arsenal.lockTarget : null, s.missiles)) events.push({ type: 'launch', owner: p });
    if (pressed('flare') && dropFlare(s.arsenal, p, s.missiles)) events.push({ type: 'flare', owner: p });
  }

  const lead = aggressor(s);
  for (const b of s.bandits) {
    const j = b.jet;
    if (!j.alive) continue;
    // never let one drop out of the fight
    if (length(sub(j.pos, p.pos)) > 2600) { const x = p.pos.x + (j.pos.x < p.pos.x ? -700 : 900); Object.assign(j.pos, { x, z: centre(x) + (zoneAt(x) === 'canyon' ? 0 : b.brain.lane * 700), y: Math.max(p.pos.y, height(x, centre(x)) + 90) }); j.yaw = 0; }
    stepFlight(j, think(b.brain, j, p, dt), dt);
    if (!j.alive) continue;
    const range = length(sub(p.pos, j.pos)), aim = angleTo(j, p.pos);
    b.wait -= dt;
    if (p.alive && b === lead && s.time > 8 && b.wait <= 0 && aim < .5 && range > 250 && range < 1600 && !s.missiles.some(m => m.target === p)) {
      b.arsenal.missiles = 1; launch(b.arsenal, j, p, s.missiles); b.wait = s.rules.every; events.push({ type: 'incoming', owner: j });
    }
    // gun bursts: one second on, three off
    if (p.alive && s.time > 6 && aim < .09 && range < 650 && (s.time + b.brain.id * 1.3) % 4 < 1) {
      const fired = stepGun(b.arsenal, j, true, [], dt);
      if (fired.length) { events.push({ type: 'gun', owner: j, target: p }); if (aim < .05) hurt(s, s.rules.gunDamage, events); }
    } else stepGun(b.arsenal, j, false, [], dt);
  }

  for (const e of stepMissiles(s.missiles, dt)) {
    events.push(e);
    if (e.type !== 'hit') continue;
    if (e.target === p) hurt(s, s.rules.missileDamage, events); else e.target.health -= 100;
  }

  for (const b of s.bandits) if (!b.dead && (b.jet.health <= 0 || !b.jet.alive)) {
    b.dead = true; b.jet.alive = false; b.jet.health = 0; s.kills++; events.push({ type: 'explosion', pos: { ...b.jet.pos }, vel: { ...b.jet.vel } });
  }
  if (p.health <= 0 || !p.alive) { p.alive = false; p.health = 0; s.status = 'lost'; events.push({ type: 'explosion', pos: { ...p.pos }, vel: { ...p.vel } }); }
  else if (s.kills === 3) s.status = 'won';
  return events;
}

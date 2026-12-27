import { forward } from './flight.js';
import { height } from './terrain.js';
export const LOCK_TIME = 1.2, LOCK_RANGE = 1800, LOCK_CONE = .35, GUN_RANGE = 900, MISSILE_LIFE = 8, FLARE_WINDOW = 1.5;
export const createArsenal = () => ({ missiles: 8, flares: 4, heat: 0, overheated: false, cooldown: 0, lockProgress: 0, lockTarget: null });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const length = v => Math.hypot(v.x, v.y, v.z);
export function angleTo(jet, point) {
  const d = sub(point, jet.pos), f = forward(jet);
  return Math.acos(Math.max(-1, Math.min(1, (d.x * f.x + d.y * f.y + d.z * f.z) / (length(d) || 1))));
}
export function stepLock(a, jet, targets, dt) {
  const inCone = t => t.alive && length(sub(t.pos, jet.pos)) < LOCK_RANGE && angleTo(jet, t.pos) < LOCK_CONE;
  if (!a.lockTarget || !inCone(a.lockTarget)) {
    a.lockProgress = 0;
    a.lockTarget = targets.filter(inCone).sort((p, q) => angleTo(jet, p.pos) - angleTo(jet, q.pos))[0] || null;
  }
  if (a.lockTarget) a.lockProgress = Math.min(1, a.lockProgress + dt / LOCK_TIME + 1e-9);
}
// hit-scan with a little aim assist; returns events
export function stepGun(a, jet, held, targets, dt, { assist = .06, damage = 6 } = {}) {
  const events = [];
  a.cooldown = Math.max(0, a.cooldown - dt); a.heat = Math.max(0, a.heat - .35 * dt);
  if (a.overheated && a.heat < .35) a.overheated = false;
  if (held && !a.overheated && a.cooldown === 0) {
    a.cooldown = 1 / 12; a.heat += .06; if (a.heat >= 1) a.overheated = true;
    const target = targets.find(t => t.alive && length(sub(t.pos, jet.pos)) < GUN_RANGE && angleTo(jet, t.pos) < assist + 9 / length(sub(t.pos, jet.pos)));
    events.push({ type: 'gun', owner: jet, target: target || null });
    if (target) { target.health -= damage; events.push({ type: 'gunhit', target }); }
  }
  return events;
}
export function launch(a, owner, target, list) {
  if (a.missiles <= 0) return false;
  a.missiles--;
  const f = forward(owner);
  list.push({ owner, target, age: 0, speed: owner.speed + 60, pos: { x: owner.pos.x + f.x * 8, y: owner.pos.y - 2, z: owner.pos.z + f.z * 8 }, dir: { ...f } });
  return true;
}
export function stepMissiles(list, dt) {
  const events = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i]; m.age += dt; m.speed = Math.min(520, m.speed + 220 * dt);
    if (m.target && m.target.alive) {
      const d = sub(m.target.pos, m.pos), l = length(d) || 1, k = Math.min(1, 1.7 * dt / (Math.acos(Math.max(-1, Math.min(1, (d.x * m.dir.x + d.y * m.dir.y + d.z * m.dir.z) / l))) || 1e-6));
      for (const c of ['x', 'y', 'z']) m.dir[c] += (d[c] / l - m.dir[c]) * k;
      const n = length(m.dir) || 1; for (const c of ['x', 'y', 'z']) m.dir[c] /= n;
    }
    const step = m.speed * dt, from = { ...m.pos };
    for (const c of ['x', 'y', 'z']) m.pos[c] += m.dir[c] * step;
    let done = null;
    if (m.target?.alive) { // closest approach along this step, relative to the moving target
      const t = m.target, rel = sub(t.pos, from), along = Math.max(0, Math.min(step, rel.x * m.dir.x + rel.y * m.dir.y + rel.z * m.dir.z));
      if (length({ x: rel.x - m.dir.x * along, y: rel.y - m.dir.y * along, z: rel.z - m.dir.z * along }) < 20) done = { type: 'hit', target: t, owner: m.owner, pos: { ...t.pos } };
    }
    if (!done && (m.pos.y <= Math.max(0, height(m.pos.x, m.pos.z)) || m.age > MISSILE_LIFE)) done = { type: 'burst', pos: { ...m.pos } };
    if (done) { events.push(done); list.splice(i, 1); }
  }
  return events;
}
export function dropFlare(a, jet, missiles) {
  if (a.flares <= 0) return false;
  a.flares--;
  for (const m of missiles) if (m.target === jet && length(sub(jet.pos, m.pos)) / m.speed < FLARE_WINDOW) m.target = null;
  return true;
}

import * as THREE from 'three';
import { puffBatch } from './puffs.js';
import { uni } from './shaders.js';
import { hash, clamp } from '../sim/math.js';

export function createEffects(scene) {
  const smoke = puffBatch(scene, 2500, false), fire = puffBatch(scene, 1800, true);
  const beam = new THREE.CylinderGeometry(.18, .18, 14, 5).rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 2, .8, THREE.LinearSRGBColorSpace), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const tracers = Array.from({ length: 60 }, () => { const m = new THREE.Mesh(beam, beamMat); m.visible = false; m.userData.v = new THREE.Vector3(); scene.add(m); return m; });
  const body = new THREE.CylinderGeometry(.22, .22, 3.4, 8).rotateZ(Math.PI / 2), grey = new THREE.MeshBasicMaterial({ color: 0xd8d8d8 });
  const rounds = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(body, grey); m.visible = false; scene.add(m); return m; });
  const booms = [], flares = [], X = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3();
  let next = 0, blast = 0, clock = 0;
  const at = (x, y, z) => ({ x, y, z });
  const tracer = (from, to) => { const m = tracers[next++ % tracers.length]; m.position.set(from.x, from.y, from.z); v.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize(); m.quaternion.setFromUnitVectors(X, v); m.userData.v.copy(v).multiplyScalar(900); m.userData.life = .6; m.visible = true; };

  function explosion(b, low) {
    const a = b.age, p = b.pos, travel = (1 - Math.exp(-a * 1.6)) / 1.6 * .3, n = low ? 30 : 60;
    const cx = p.x + b.vel.x * travel, cy = p.y + b.vel.y * travel, cz = p.z + b.vel.z * travel;
    for (let i = 0; i < n; i++) {
      const u = hash(i, b.seed) * 2 - 1, th = hash(i, b.seed + 1) * 6.283, ring = Math.sqrt(1 - u * u), sp = (1 - Math.exp(-a * 4.2)) * 24 * (.3 + 1.15 * hash(i, 5));
      const q = at(cx + Math.cos(th) * ring * sp, cy + u * sp + a * 5, cz + Math.sin(th) * ring * sp), hot = clamp(1 - a / (1.1 + hash(i, 8)));
      if (hot > 0) fire.add(q, 24 * (.13 + a * .17) * (.5 + hash(i, 9)), [.5 + 1.1 * hot, .06 + .72 * hot * hot, .01 + .2 * hot ** 3], .42 * hot);
      if (i % 2 === 0 && a > .12) { const g = .035 + .08 * hash(i, 3); smoke.add(q, 24 * (.2 + a * .17), [g + .5 * Math.exp(-a * 4), g + .16 * Math.exp(-a * 4), g], clamp((a - .1) * 2.5) * clamp(.88 - a / 6)); }
    }
    if (a < .2) fire.add(p, 16 + a * 120, [2.2, 1.5, .8], .8 * (1 - a / .2));
    for (let i = 0; i < (low ? 24 : 60); i++) {
      const u = hash(i, b.seed + 7) * 2 - 1, th = hash(i, b.seed + 8) * 6.283, ring = Math.sqrt(1 - u * u), life = .7 + 1.6 * hash(i, 12), speed = 50 + 130 * hash(i, 13);
      if (a > life) continue;
      for (let k = 0; k < 4; k++) { const s = a - k * .012; if (s < 0) break; const d = (1 - Math.exp(-s * 2)) / 2 * speed;
        fire.add(at(cx + Math.cos(th) * ring * d, cy + u * d - 14 * s * s, cz + Math.sin(th) * ring * d), .55 - k * .09, [2.4, 1.2, .3], (1 - a / life) * (1 - k / 5)); }
    }
  }
  return {
    smoke, fire,
    get blast() { return blast; },
    reset() { booms.length = flares.length = 0; blast = 0; tracers.forEach(m => m.visible = false); },
    // react to sim events; `player` decides how hard the camera shakes
    handle(events, player) {
      for (const e of events) {
        if (e.type === 'gun') { const o = e.owner, f = { x: o.vel.x / o.speed, y: o.vel.y / o.speed, z: o.vel.z / o.speed };
          for (const side of [-1.6, 1.6]) { const from = at(o.pos.x + f.x * 14 - f.z * side, o.pos.y + f.y * 14, o.pos.z + f.z * 14 + f.x * side);
            tracer(from, e.target ? e.target.pos : at(from.x + f.x * 900, from.y + f.y * 900, from.z + f.z * 900)); }
          fire.add(at(o.pos.x + f.x * 12, o.pos.y, o.pos.z + f.z * 12), 2.2, [1, .75, .35], .8); }
        else if (e.type === 'gunhit') { const q = e.target.pos; for (let i = 0; i < 5; i++) fire.add(at(q.x + (hash(clock, i) - .5) * 6, q.y + (hash(i, clock) - .5) * 3, q.z + (hash(clock + 2, i) - .5) * 6), 1.4, [3, 1.8, .5], .9); }
        else if (e.type === 'damage') blast += .5;
        else if (e.type === 'flare') for (let i = 0; i < 12; i++) { const o = e.owner; flares.push({ age: -i * .07, pos: { ...o.pos }, vel: { x: o.vel.x * .55, y: -6, z: o.vel.z * .55 + (i % 2 ? 40 : -40) } }); }
        else if (e.type === 'explosion' || e.type === 'hit' || e.type === 'burst') {
          const big = e.type === 'explosion';
          if (big) booms.push({ age: 0, pos: e.pos, vel: e.vel, seed: booms.length + 3 });
          else for (let i = 0; i < 10; i++) fire.add(at(e.pos.x + (hash(i, 1) - .5) * 14, e.pos.y + (hash(i, 2) - .5) * 14, e.pos.z + (hash(i, 3) - .5) * 14), 7, [2, .9, .2], .9);
          const d = Math.hypot(e.pos.x - player.pos.x, e.pos.y - player.pos.y, e.pos.z - player.pos.z);
          blast += (big ? 1.4 : .5) / (1 + (d / 250) ** 2);
        }
      }
    },
    // call once per rendered frame, before flushing
    update(dt, state, low) {
      clock += dt; blast *= Math.exp(-dt * 2.6);
      uni.flash.value.set(0, -999, 0, 0);
      for (let i = booms.length - 1; i >= 0; i--) { const b = booms[i]; b.age += dt; if (b.age > 6) { booms.splice(i, 1); continue; } explosion(b, low); if (b.age < 1.2) uni.flash.value.set(b.pos.x, b.pos.y, b.pos.z, 3 * Math.exp(-b.age * 2.6)); }
      for (const m of tracers) if (m.visible) { m.userData.life -= dt; m.position.addScaledVector(m.userData.v, dt); if (m.userData.life <= 0) m.visible = false; }
      for (let i = flares.length - 1; i >= 0; i--) { const f = flares[i]; f.age += dt; if (f.age > 2.2) { flares.splice(i, 1); continue; } if (f.age < 0) continue;
        f.vel.y -= 14 * dt; for (const c of ['x', 'y', 'z']) { f.pos[c] += f.vel[c] * dt; f.vel[c] *= Math.exp(-dt); }
        fire.add(f.pos, 3.6, [4.5, 3.2, 1.8], clamp(1 - f.age / 2.2)); if ((clock * 30 | 0) % 2) smoke.add({ ...f.pos }, 2, [.9, .86, .84], .25); }
      const list = state?.missiles || [];
      rounds.forEach((m, i) => {
        const r = list[i]; m.visible = !!r; if (!r) return;
        m.position.set(r.pos.x, r.pos.y, r.pos.z); m.quaternion.setFromUnitVectors(X, v.set(r.dir.x, r.dir.y, r.dir.z));
        fire.add(r.pos, 3.4, [4, 2.2, .9], .95);
        for (let k = 1; k < 22; k++) { const s = k * r.speed * .012; if (k * .012 > r.age) break; smoke.add(at(r.pos.x - r.dir.x * s, r.pos.y - r.dir.y * s, r.pos.z - r.dir.z * s), .8 + k * .25, [.82, .78, .76], .45 * (1 - k / 22)); }
      });
      // damage smoke
      if (state) for (const j of [state.player, ...state.bandits.map(b => b.jet)]) if (j.alive && j.health < 60)
        for (let k = 0; k < 14; k++) { const s = k * .03; smoke.add(at(j.pos.x - j.vel.x * s, j.pos.y - j.vel.y * s + k * .25, j.pos.z - j.vel.z * s), 1 + k * .45, [.12, .11, .11], .45 * (1 - k / 14) * (1 - j.health / 70)); }
    },
  };
}

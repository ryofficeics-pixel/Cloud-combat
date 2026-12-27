// screen position of a world point; off-screen points give the direction for an edge arrow
export function project(p, camera, width, height) {
  const e = camera.matrixWorldInverse.elements;
  const x = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], z = e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14];
  const t = Math.tan(camera.fov * Math.PI / 360), nx = x / (-z * t * camera.aspect), ny = y / (-z * t);
  const onScreen = z < 0 && Math.abs(nx) <= 1 && Math.abs(ny) <= 1;
  return { onScreen, x: (nx + 1) / 2 * width, y: (1 - ny) / 2 * height, angle: Math.atan2(-y, x) };
}
// heading-up radar coordinates in -1..1 (up is negative y)
export function radarPoint(me, pos, range) {
  const dx = pos.x - me.pos.x, dz = pos.z - me.pos.z, c = Math.cos(me.yaw), s = Math.sin(me.yaw);
  let x = (dz * c - dx * s) / range, y = -(dx * c + dz * s) / range;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return { x, y };
}
export function createHud(canvas) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0;
  return {
    resize(width, height) { const d = Math.min(devicePixelRatio || 1, 2); w = width; h = height; canvas.width = w * d; canvas.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); },
    draw(s, camera, cockpit) {
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const p = s.player, a = s.arsenal;
      g.lineWidth = 2; g.font = '600 11px system-ui'; g.textAlign = 'center';
      // gun sight
      const nose = { x: p.pos.x + p.vel.x * 3, y: p.pos.y + p.vel.y * 3, z: p.pos.z + p.vel.z * 3 }, n = project(nose, camera, w, h);
      g.strokeStyle = a.overheated ? '#ff5040' : '#9dffb0';
      if (n.onScreen) { g.beginPath(); g.arc(n.x, n.y, 13, 0, 6.29); g.moveTo(n.x - 22, n.y); g.lineTo(n.x - 13, n.y); g.moveTo(n.x + 13, n.y); g.lineTo(n.x + 22, n.y); g.stroke();
        if (a.heat > .01) { g.beginPath(); g.arc(n.x, n.y, 18, Math.PI / 2, Math.PI / 2 + Math.min(1, a.heat) * 6.28); g.stroke(); } }
      for (const b of s.bandits) {
        if (!b.jet.alive) continue;
        const q = project(b.jet.pos, camera, w, h), locking = a.lockTarget === b.jet, locked = locking && a.lockProgress >= 1;
        g.strokeStyle = g.fillStyle = locked ? '#ff4030' : '#9dffb0';
        const dist = Math.round(Math.hypot(b.jet.pos.x - p.pos.x, b.jet.pos.y - p.pos.y, b.jet.pos.z - p.pos.z));
        if (q.onScreen) {
          g.strokeRect(q.x - 14, q.y - 14, 28, 28); g.fillText(`${(dist / 1000).toFixed(1)} km`, q.x, q.y + 28);
          if (locking) { const r = 40 - 22 * a.lockProgress; g.beginPath(); g.moveTo(q.x, q.y - r); g.lineTo(q.x + r, q.y); g.lineTo(q.x, q.y + r); g.lineTo(q.x - r, q.y); g.closePath(); g.stroke(); if (locked) g.fillText('LOCK', q.x, q.y - 22); }
        } else {
          const r = Math.min(w, h) * .36, x = w / 2 + Math.cos(q.angle) * r, y = h / 2 + Math.sin(q.angle) * r;
          g.save(); g.translate(x, y); g.rotate(q.angle); g.beginPath(); g.moveTo(12, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.fill(); g.restore();
        }
      }
      // radar
      const R = Math.min(44, h * .12), cx = w - R - 14, cy = 44 + R;
      g.fillStyle = '#06101a99'; g.beginPath(); g.arc(cx, cy, R, 0, 6.29); g.fill(); g.strokeStyle = '#9dffb080'; g.stroke();
      const dot = (pos, color, size) => { const q = radarPoint(p, pos, 2500); g.fillStyle = color; g.beginPath(); g.arc(cx + q.x * R, cy + q.y * R, size, 0, 6.29); g.fill(); };
      for (const b of s.bandits) if (b.jet.alive) dot(b.jet.pos, '#ff5040', 3.5);
      for (const m of s.missiles) if (m.target === p) dot(m.pos, '#ffd23f', 2.5);
      dot(p.pos, '#ffffff', 3);
      // status
      g.textAlign = 'left'; g.fillStyle = '#0008'; g.fillRect(16, 40, 130, 8); g.fillStyle = p.health > 35 ? '#9dffb0' : '#ff5040'; g.fillRect(16, 40, 1.3 * p.health, 8);
      g.fillStyle = '#eaf4ff'; g.fillText(`HULL ${Math.ceil(p.health)}`, 16, 62); g.fillText(`MSL ${a.missiles}   FLR ${a.flares}`, 16, 78); g.fillText(`BANDITS ${3 - s.kills}   ${s.zone.toUpperCase()}`, 16, 94);
      g.textAlign = 'center';
      if (s.missiles.some(m => m.target === p) && (s.time * 6 | 0) % 2) { g.fillStyle = '#ff4030'; g.font = '700 22px system-ui'; g.fillText('MISSILE', w / 2, h * .3); }
      if (cockpit) { g.fillStyle = '#05080cdd'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * .72); g.quadraticCurveTo(w * .25, h * .86, w * .38, h); g.fill(); g.beginPath(); g.moveTo(w, h); g.lineTo(w, h * .72); g.quadraticCurveTo(w * .75, h * .86, w * .62, h); g.fill(); g.strokeStyle = '#05080cbb'; g.lineWidth = 14; g.beginPath(); g.moveTo(w * .08, h); g.quadraticCurveTo(w / 2, -h * .35, w * .92, h); g.stroke(); }
    },
  };
}

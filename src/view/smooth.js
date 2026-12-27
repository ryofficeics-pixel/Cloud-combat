// The sim runs at a fixed 60 Hz but screens do not: draw everything part-way between the last two steps.
const ANGLES = ['yaw', 'pitch', 'roll'], AXES = ['x', 'y', 'z'];
export function createSmoother() {
  const before = new WeakMap();
  return {
    // call before each sim step
    capture(objects) { for (const o of objects) before.set(o, { ...o.pos, yaw: o.yaw, pitch: o.pitch, roll: o.roll }); },
    // moves objects to their drawn pose; the returned function puts the sim state back
    apply(objects, alpha) {
      const saved = [];
      for (const o of objects) {
        const was = before.get(o);
        if (!was || Math.hypot(o.pos.x - was.x, o.pos.y - was.y, o.pos.z - was.z) > 60) continue; // new or teleported
        const now = { ...o.pos, yaw: o.yaw, pitch: o.pitch, roll: o.roll };
        saved.push([o, now]);
        for (const k of AXES) o.pos[k] = was[k] + (now[k] - was[k]) * alpha;
        for (const k of ANGLES) if (now[k] !== undefined) o[k] = was[k] + (now[k] - was[k]) * alpha;
      }
      return () => { for (const [o, now] of saved) { for (const k of AXES) o.pos[k] = now[k]; for (const k of ANGLES) if (now[k] !== undefined) o[k] = now[k]; } };
    },
  };
}

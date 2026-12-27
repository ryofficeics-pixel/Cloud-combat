import { clamp } from './math.js';
import { height, centre } from './terrain.js';
export const MIN_SPEED = 90, MAX_SPEED = 320, CEILING = 2200, CORRIDOR = 1100;
export const idle = () => ({ pitch: 0, turn: 0, throttle: .55, gun: false, missile: false, flare: false });
export const createJet = ({ x = 0, y = 700, z = centre(x), speed = 180 } = {}) =>
  ({ pos: { x, y, z }, vel: { x: speed, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, speed, health: 100, alive: true, warning: '' });
export const forward = j => ({ x: Math.cos(j.yaw) * Math.cos(j.pitch), y: Math.sin(j.pitch), z: Math.sin(j.yaw) * Math.cos(j.pitch) });
const ease = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt));

export function stepFlight(j, input, dt) {
  if (!j.alive) return j;
  let { turn, pitch } = input;
  j.warning = '';
  // the mission runs toward +X: turn the jet back if it strays
  const off = j.pos.z - centre(j.pos.x);
  if (Math.abs(j.yaw) > 1.9) { turn = -Math.sign(j.yaw); j.warning = 'turn back'; }
  else if (Math.abs(off) > CORRIDOR && off * j.yaw >= 0) { turn = -Math.sign(off); j.warning = 'leaving area'; }
  if (j.pos.y > CEILING) { pitch = Math.min(pitch, -.5); j.warning = 'too high'; }
  j.speed = ease(j.speed, MIN_SPEED + (MAX_SPEED - MIN_SPEED) * clamp(input.throttle), .7, dt);
  j.roll = ease(j.roll, turn * 1.25, turn ? 5 : 3.5, dt);
  j.pitch = ease(j.pitch, pitch * 1.0, pitch ? 2.2 : 3.5, dt);
  j.yaw += turn * .75 * dt;
  const f = forward(j);
  j.vel = { x: f.x * j.speed, y: f.y * j.speed, z: f.z * j.speed };
  j.pos.x += j.vel.x * dt; j.pos.y += j.vel.y * dt; j.pos.z += j.vel.z * dt;
  if (j.pos.y <= 0 || j.pos.y <= height(j.pos.x, j.pos.z)) { j.alive = false; j.health = 0; }
  return j;
}

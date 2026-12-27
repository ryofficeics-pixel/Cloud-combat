import { idle } from './flight.js';
import { height, centre, zoneAt } from './terrain.js';
import { clamp } from './math.js';
export const LANE = 550;
export const createBrain = id => ({ id, lane: id < 3 ? id - 1 : 0, mode: 'pursue', timer: 4 + id * 1.7, side: id % 2 ? 1 : -1 });
// steering for a computer pilot: chase, break away, reposition, and never fly into the ground
export function think(brain, self, target, dt) {
  const input = idle();
  brain.timer -= dt;
  if (brain.timer <= 0) {
    brain.mode = brain.mode === 'pursue' ? 'evade' : brain.mode === 'evade' ? 'reposition' : 'pursue';
    brain.timer = brain.mode === 'pursue' ? 9 : 3; brain.side = -brain.side;
  }
  const canyon = zoneAt(self.pos.x) === 'canyon' || zoneAt(self.pos.x + 900) === 'canyon';
  const dx = target ? target.pos.x - self.pos.x : 1000, dz = target ? target.pos.z - self.pos.z : 0, dist = Math.hypot(dx, dz);
  // each bandit holds its own lane until it closes in; one that is ahead waits there instead of swerving back
  const off = dz + brain.lane * LANE * clamp((dist - 300) / 900);
  let want = Math.atan2(off, dx < 200 ? 700 : dx), wantY = target ? target.pos.y : 400;
  const away = brain.lane || brain.side; // the wingmen break outward, not through each other
  if (brain.mode === 'evade') { want += away * (dist < 600 ? 1.1 : .35); wantY += 90; }
  if (brain.mode === 'reposition') want += away * (dist < 600 ? .5 : .15);
  const ahead = self.pos.x + 260;
  if (canyon) want = Math.atan2(centre(ahead) - self.pos.z + brain.side * 12, ahead - self.pos.x);
  else if (Math.abs(want) > 1.4) want = 1.4 * Math.sign(want); // the fight keeps moving forward
  input.turn = clamp((want - self.yaw) * 3, -1, 1);
  // highest ground along the path we are about to fly
  let floor = 0;
  for (let s = .2; s <= 3.5; s += .3) {
    const x = self.pos.x + Math.cos(self.yaw) * self.speed * s;
    floor = Math.max(floor, height(x, canyon ? centre(x) : self.pos.z + Math.sin(self.yaw) * self.speed * s));
  }
  wantY = canyon ? clamp(wantY, floor + 70, floor + 130) : Math.max(wantY, floor + 110);
  input.pitch = clamp((wantY - self.pos.y) / 70, -.7, 1);
  if (self.pos.y < floor + 45) input.pitch = 1;
  input.throttle = canyon ? (dx < 150 ? .2 : .6) : dist > 700 && dx > 0 ? 1 : dx < 100 ? .1 : .5;
  return input;
}

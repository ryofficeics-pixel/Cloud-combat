import { idle } from './flight.js';
import { height, centre, zoneAt } from './terrain.js';
import { clamp } from './math.js';
export const createBrain = id => ({ id, mode: 'pursue', timer: 4 + id * 1.7, side: id % 2 ? 1 : -1 });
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
  let want = Math.atan2(dz, dx), wantY = target ? target.pos.y : 400;
  if (brain.mode === 'evade') { want += brain.side * 1.1; wantY += 90; }
  if (brain.mode === 'reposition') want += brain.side * .5;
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

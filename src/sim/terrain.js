import { smooth, vnoise } from './math.js';
export const ZONES = [['clouds', 0], ['ocean', 6000], ['forest', 16000], ['canyon', 26000], ['snow', 36000], ['finale', 48000]];
export const zoneAt = x => ZONES.reduce((z, [name, from]) => (x >= from ? name : z), 'clouds');
const window_ = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));
export const centre = x => 130 * Math.sin((x - 26000) * 2 * Math.PI / 2600) * window_(x, 25800, 27000, 35000, 36200)
  + 90 * Math.sin(x * 2 * Math.PI / 3100) * window_(x, 15000, 17000, 48000, 50000);
function ridged(x, y) {
  let s = 0, a = .55;
  for (let i = 0; i < 4; i++) { const r = 1 - Math.abs(vnoise(x, y) * 2 - 1); s += a * r * r; x = x * 2.07 + 5.3; y = y * 2.07 + 1.7; a *= .5; }
  return s;
}
export function height(x, z) {
  const d = Math.abs(z - centre(x));
  const land = smooth(15600, 16500, x + 420 * (vnoise(z / 500, 3) - .5));
  const canyon = window_(x, 25500, 26700, 35500, 36500), snow = smooth(35800, 37200, x);
  const floorW = 150 - 60 * canyon, wall = smooth(floorW, floorW + 260 - 140 * canyon, d), r = ridged(x / 420, z / 420);
  let h = 6 + 22 * vnoise(x / 160, z / 160) + wall * (60 + 190 * canyon + 120 * snow + (210 + 190 * snow) * r);
  h += canyon * smooth(floorW - 20, floorW + 30, d) * (60 * ridged(x / 110, z / 110) + 18 * vnoise(x / 28, z / 28));
  h += snow * 60 * r * wall;
  const stack = Math.max(0, vnoise(x / 90 + 40, z / 90) - .8) * 5 * smooth(90, 160, d) * smooth(6500, 7500, x) * (1 - land);
  return -25 + land * (h + 25) + stack * 110;
}

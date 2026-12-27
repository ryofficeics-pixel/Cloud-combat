import * as THREE from 'three';
import { height, centre } from '../sim/terrain.js';
import { clamp, smooth, hash, vnoise } from '../sim/math.js';
import { mat, SUN } from './shaders.js';
import { createTreeKit } from './trees.js';

export const CHUNK = 400, BEHIND = 3, AHEAD = 13;
const zs = []; for (let z = 0; z < 1600; z += z < 200 ? 12 : z < 500 ? 25 : 90) zs.push(z);
const ZS = [...zs.slice(1).map(z => -z).reverse(), ...zs];

const terrainMat = mat(`
void main(){
  vec3 N=normalize(n); float dist=distance(wp,cameraPosition);
  vec3 an=abs(N); vec2 q=an.y>.65?wp.xz:(an.x>an.z?wp.zy:wp.xy);
  float fine=1.-smoothstep(300.,1200.,dist);
  float mid=fbm(q*.045), nz=mix(.5,fbm(q*.35),fine), big=fbm(wp.xz*.006);
  float bx=fbm(q*.09+vec2(.08,0.))-fbm(q*.09-vec2(.08,0.)), by=fbm(q*.09+vec2(0.,.08))-fbm(q*.09-vec2(0.,.08));
  vec3 B=normalize(N-vec3(bx,by,bx-by)*mix(2.,6.,1.-an.y)*(.25+.75*fine));
  float strata=fbm(vec2(wp.y*.11+big*5.+mid,(wp.x+wp.z)*.003));
  vec3 rock=mix(vec3(.13,.115,.11),vec3(.44,.34,.27),smoothstep(.3,.7,strata));
  rock=mix(rock,vec3(.33,.31,.29),smoothstep(.45,.7,big))*(.55+.9*mid)*(.7+.6*nz);
  vec3 grass=mix(vec3(.045,.085,.04),vec3(.20,.20,.08),smoothstep(.3,.7,mid))*(.6+.8*nz);
  vec3 c=mix(rock,grass,smoothstep(.62,.84,N.y+.25*(mid-.5)));
  c=mix(c,vec3(.55,.45,.32)*(.7+.6*nz),smoothstep(8.,2.,wp.y));
  float snow=smoothstep(36000.,37000.,wp.x+400.*(big-.5));
  float s=max(snow*smoothstep(.45,.68,B.y+.5*(mid-.5)+.1), smoothstep(330.,420.,wp.y+90.*(mid-.5))*smoothstep(.55,.75,N.y));
  c=mix(c,vec3(.84,.87,.93)*(.9+.2*nz),s);
  float dif=max(dot(B,sun),0.)*col.r;
  vec3 lit=c*(vec3(1.55,1.05,.66)*dif*1.25+vec3(.38,.50,.76)*(.6+.4*B.y)*col.g*canyonLift(wp.x)+flashLight(wp)*2.);
  gl_FragColor=vec4(fogIt(lit,wp),1.); }`, {}, { vertexColors: true });

function sunlit(x, y, z) {
  let s = 1;
  for (let d = 14; d < 700 && s > 0; d *= 1.7) s = Math.min(s, clamp((y + SUN.y * d - height(x + SUN.x * d, z + SUN.z * d)) / (d * .08) + .5));
  return s;
}

function buildChunk(scene, kit, i, treeCount) {
  const x0 = i * CHUNK, nx = 24, pos = [], nor = [], col = [], idx = [], m = ZS.length;
  for (let a = 0; a <= nx; a++) { const x = x0 + a * CHUNK / nx, c = centre(x); for (const dz of ZS) {
    const z = dz + c, y = height(x, z); pos.push(x, y, z);
    const nn = new THREE.Vector3(height(x - 5, z) - height(x + 5, z), 10, height(x, z - 5) - height(x, z + 5)).normalize(); nor.push(nn.x, nn.y, nn.z);
    const around = (height(x - 28, z) + height(x + 28, z) + height(x, z - 28) + height(x, z + 28)) / 4;
    col.push(y < -10 ? 1 : sunlit(x, y + 1.5, z), clamp(1 - (around - y) / 40, .35, 1), 0);
  } }
  for (let a = 0; a < nx; a++) for (let j = 0; j < m - 1; j++) { const p = a * m + j, q = p + m; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere();
  const land = new THREE.Mesh(g, terrainMat), meshes = [land];

  const list = [];
  for (let k = 0; k < treeCount; k++) {
    const x = x0 + hash(k, i) * CHUNK, r = hash(i, k * 1.7), z = centre(x) + (hash(k * 3.1, i + 9) < .5 ? -1 : 1) * Math.pow(r, 1.6) * 650;
    const y = height(x, z);
    if (y < 4 || y > 300 || Math.abs(height(x + 5, z) - y) + Math.abs(height(x, z + 5) - y) > 10 || vnoise(x / 120, z / 120) < .28) continue;
    list.push([x, y, z, 1.5 + 2.6 * Math.pow(hash(k, k + i), 1.4), sunlit(x, y + 8, z), k]);
  }
  const d = new THREE.Object3D(), tint = new THREE.Color();
  const make = (geo, material, items) => {
    const im = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach(([x, y, z, s, sh, k], n) => { d.position.set(x, y - .6, z); d.scale.set(s * (.8 + .4 * hash(k, 2)), s * (.85 + .55 * hash(k, 8)), s * (.8 + .4 * hash(k, 4))); d.rotation.set(0, k * 2.4, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix); im.setColorAt(n, tint.setRGB(sh, 1, 1, THREE.LinearSRGBColorSpace)); });
    im.computeBoundingSphere(); im.visible = false; return im;
  };
  const far = list.length ? make(kit.far, kit.farMat, list) : null;
  const near = list.length >= 3 ? kit.near.map((geo, v) => make(geo, kit.nearMat, list.filter((_, n) => n % 3 === v))) : [];
  if (far) meshes.push(far, ...near);
  meshes.forEach(o => scene.add(o));
  return { far, near, dispose() { meshes.forEach(o => { scene.remove(o); if (o.isInstancedMesh) o.dispose(); }); g.dispose(); } };
}

export function createWorld(scene) {
  const kit = createTreeKit(), chunks = new Map();
  return {
    chunks,
    // builds at most `budget` missing chunks, nearest first
    update(x, budget = 1, treeCount = 700) {
      const here = Math.floor(x / CHUNK);
      for (const [i, c] of chunks) if (i < here - BEHIND || i > here + AHEAD) { c.dispose(); chunks.delete(i); }
      const order = [0, 1, -1]; for (let k = 2; k <= AHEAD; k++) { order.push(k); if (k <= BEHIND) order.push(-k); }
      for (const k of order) { if (budget <= 0) break; if (!chunks.has(here + k)) { chunks.set(here + k, buildChunk(scene, kit, here + k, treeCount)); budget--; } }
      for (const [i, c] of chunks) { const close = i - here >= 0 && i - here <= 1; if (!c.far) continue; c.near.forEach(m => m.visible = close && c.near.length > 0); c.far.visible = !(close && c.near.length); }
    },
  };
}

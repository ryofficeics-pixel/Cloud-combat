import * as THREE from 'three';
import { mat } from './shaders.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.lineCap = 'round'; draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; }
function needles(x, x0, y0, x1, y1, len, width) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  for (let d = 0; d < L; d += 2.2) for (const side of [-1, 1]) { const px = x0 + dx * d / L, py = y0 + dy * d / L, q = a + side * (.75 + .5 * rnd()), l = len * (.55 + .6 * rnd()) * (1 - .45 * d / L), g = 90 + rnd() * 165 | 0;
    x.strokeStyle = `rgb(${g},${g},${g})`; x.lineWidth = width; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(q) * l, py + Math.sin(q) * l); x.stroke(); }
}
function quads() { const pos = [], nor = [], uvs = [], col = [], idx = [];
  return { quad(p, n, uv, ao, bark = 0) { const b = pos.length / 3; p.forEach((v, i) => { pos.push(...v); nor.push(...n[i]); uvs.push(...uv[i]); col.push(1, ao[i], bark); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); },
    done() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uvs, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g; } }; }
function branchTree(s) {
  seed = s; const q = quads(), H = 4.2;
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283, p = (w, r, y) => [Math.cos(w) * r, y, Math.sin(w) * r], nn = w => [Math.cos(w), 0, Math.sin(w)];
    q.quad([p(a, .13, 0), p(b, .13, 0), p(b, .02, H * .93), p(a, .02, H * .93)], [nn(a), nn(b), nn(b), nn(a)], [[0, 0], [1, 0], [1, 1], [0, 1]], [.5, .5, .7, .7], 2); }
  for (let k = 0; k < 30; k++) {
    const u = k / 30, y = .55 + u * (H - .75), a = k * 2.39996 + rnd() * .5, len = (1.45 * (1 - u) + .28) * (.8 + .45 * rnd()), wid = len * .78, droop = len * (.22 + .25 * rnd()) * (1 - u * .7);
    const c = Math.cos(a), sn = Math.sin(a), at = (r, dy, side) => [c * r - sn * side, y + dy, sn * r + c * side], nn = [c * .55, .83, sn * .55];
    q.quad([at(0, .12, -wid * .3), at(len, -droop, -wid / 2), at(len, -droop, wid / 2), at(0, .12, wid * .3)], [nn, nn, nn, nn], [[0, 0], [1, 0], [1, 1], [0, 1]], [.3 + .4 * u, 1, 1, .3 + .4 * u]);
  }
  return q.done();
}
function cardTree() { const q = quads();
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a), sn = Math.sin(a), l = [-c * .7, .7, -sn * .7], r = [c * .7, .7, sn * .7];
    q.quad([[-c * 1.45, 0, -sn * 1.45], [c * 1.45, 0, sn * 1.45], [c * 1.45, 4.5, sn * 1.45], [-c * 1.45, 4.5, -sn * 1.45]], [l, r, r, l], [[0, 0], [1, 0], [1, 1], [0, 1]], [.45, .45, 1, 1]); }
  return q.done(); }
export function createTreeKit() {
  const branch = canvasTex(256, 128, x => {
    for (let i = 0; i < 13; i++) { const u = i / 13, bx = 6 + u * 215, side = i % 2 ? 1 : -1, l = (1 - u * .8) * 66 * (.7 + .5 * rnd()); needles(x, bx, 64, bx + l * .75, 64 + side * l * .72, 12, 2.6); }
    needles(x, 4, 64, 250, 64, 14, 2.8); });
  const whole = canvasTex(128, 256, x => { x.fillStyle = '#555'; x.fillRect(61, 40, 6, 216);
    for (let i = 0; i < 40; i++) { const u = i / 40, y = 236 - u * 222, w = (1 - u) * 56 + 4; for (const side of [-1, 1]) needles(x, 64, y - 6, 64 + side * w * (.6 + .5 * rnd()), y + 6 + rnd() * 9, 9, 2.2); }
    needles(x, 64, 40, 64, 3, 7, 1.8); });
  const leaf = map => mat(`uniform sampler2D map;
    void main(){ vec4 t=texture2D(map,vuv); float bark=step(1.5,col.b);
      float cover=t.a*(1.+2.*smoothstep(60.,500.,distance(wp,cameraPosition)));
      if(bark<.5 && cover<.4) discard;
      vec3 N=normalize(n); float snow=smoothstep(36000.,37000.,wp.x), lum=.35+1.05*t.r;
      vec3 c=mix(vec3(.028,.064,.046),vec3(.10,.115,.048),noise(wp.xz*.045))*lum;
      c=mix(c,vec3(.10,.075,.055),bark);
      c=mix(c,vec3(.74,.79,.90)*(.6+.5*t.r),snow*smoothstep(.45,.75,noise(wp.xz*1.3+wp.y*.9)+.25*col.g-.15)*(1.-bark));
      float ao=col.g, dif=max(dot(N,sun)*.6+.4,0.)*col.r;
      vec3 lit=c*(vec3(1.7,1.18,.68)*dif*1.5*(.35+.65*ao)+vec3(.50,.68,1.0)*(.35+.65*ao)*canyonLift(wp.x)+flashLight(wp)*2.);
      gl_FragColor=vec4(fogIt(lit,wp),1.); }`, { map: { value: map } }, { side: THREE.DoubleSide, vertexColors: true });
  return { near: [branchTree(11), branchTree(29), branchTree(47)], far: cardTree(), nearMat: leaf(branch), farMat: leaf(whole) };
}

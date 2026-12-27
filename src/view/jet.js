import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './shaders.js';
export const LIVERY = { hero: [[.30, .35, .43], [.68, .045, .035], [.72, .74, .76]], bandit: [[.07, .068, .078], [.95, .34, .015], [.25, .25, .26]] };
function mesh3(verts, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function grid(rows, cols, fn) { const v = [], id = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) v.push(...fn(i / rows, j / cols));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; id.push(a, b, a + 1, b, b + 1, a + 1); } return mesh3(v, id); }
// lofted body from [x, halfWidth, halfHeight, centreY, squareness]
function loft(st, seg = 28) {
  const at = (u) => { const f = u * (st.length - 1), i = Math.min(Math.floor(f), st.length - 2), k = f - i; return st[i].map((v, j) => v + (st[i + 1][j] - v) * k); };
  return grid((st.length - 1) * 4, seg, (u, t) => { const [x, w, h, cy, p] = at(u), a = t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return [x, cy + h * Math.sign(s) * Math.abs(s) ** p, w * Math.sign(c) * Math.abs(c) ** p]; });
}
// tapered airfoil surface: root/tip leading-edge x, chords, span vector
function foil(rx, rc, tx, tc, span, thick) {
  return grid(8, 24, (u, v) => { const le = rx + (tx - rx) * u, ch = rc + (tc - rc) * u, top = v < .5, k = top ? v * 2 : 2 - v * 2;
    const th = thick * (1 - .7 * u) * 2.6 * (Math.sqrt(k) - k) * (top ? 1 : -1);
    return [le - ch * k, span[1] * u + th, span[2] * u]; });
}
const jetFrag = `uniform vec3 base; uniform float spec; uniform float panels; uniform float dmg; uniform float jid;
float seam(float v, float s){ float f=abs(fract(v/s)-.5)*s; float aa=fwidth(v)*1.2; return 1.-smoothstep(.012,.012+aa,.5*s-f); }
void main(){ vec3 N=normalize(n); vec3 v=normalize(cameraPosition-wp); if(dot(N,v)<0.) N=-N;
  float dif=max(dot(N,sun),0.); vec3 r=reflect(-v,N);
  vec3 b=base;
  float blot=noise(op.xz*.9)*.6+noise(op.xz*4.+op.y*3.)*.4;
  b*=mix(1.,.82+.34*blot,panels);
  b*=mix(1.,.9+.2*noise(floor(vec2(op.x*.75,op.z*1.1))*7.3),panels*.4);
  float line=max(max(seam(op.x+.3*step(1.,abs(op.z)),1.35),seam(abs(op.z)+.4,1.7)),0.);
  b*=1.-.22*line*panels*(1.-smoothstep(40.,110.,distance(wp,cameraPosition)));
  b*=1.-.55*panels*smoothstep(-4.5,-8.5,op.x)*noise(op.xz*vec2(.8,3.));
  b=mix(b,b*1.35,panels*smoothstep(.55,.9,noise(vec2(op.x*.5,op.z*5.)))*.4);
  // grime, oil streaks, soot
  float grime=smoothstep(.42,.78,fbm(op.xz*.55+jid*7.)+.25*fbm(op.xy*2.1));
  b=mix(b,vec3(.085,.070,.052),grime*.6*panels);
  float streak=smoothstep(.55,.85,noise(vec2(op.z*6.+jid,op.x*.35)))*smoothstep(3.,-6.,op.x);
  b=mix(b,vec3(.035,.030,.026),streak*.65*panels);
  b*=1.-.3*panels*smoothstep(.6,.9,noise(op.xz*7.))*noise(op.xz*1.7);
  // battle damage: scorch patches, then holes with torn bright rims
  vec2 q=op.xz+vec2(op.y*.6,0.); q+=vec2(noise(op.xz*3.),noise(op.zx*3.+5.))*.22; vec2 cell=floor(q/1.7); float rh=hash(cell+jid*13.);
  vec2 ctr=(cell+.3+.4*vec2(hash(cell+3.+jid),hash(cell+9.+jid)))*1.7;
  float rad=.06+.17*hash(cell+21.)*hash(cell+31.), on=step(1.-.38*dmg,rh);
  float d=length((q-ctr)*vec2(.65,1.15))+(noise(q*13.)-.5)*.17;
  float scorch=on*(1.-smoothstep(rad,rad*5.,length((q-ctr)*vec2(.3,1.4))+(noise(q*4.)-.5)*.3));
  b=mix(b,vec3(.018,.014,.012),clamp(scorch*(.6+.6*noise(q*6.)),0.,.92));
  float rim=on*(1.-smoothstep(.0,.035,abs(d-rad)));
  float hole=on*(1.-smoothstep(rad-.03,rad,d));
  b=mix(b,vec3(.45,.41,.36),rim*.55); b=mix(b,vec3(.004),hole);
  b=mix(b,vec3(.03,.022,.016),dmg*.7*smoothstep(.62,.8,fbm(op.xz*.8+31.+jid)));
  float spc=spec*(1.-.65*clamp(grime*panels+scorch+hole,0.,1.));
  float sky_=.5+.5*N.y;
  vec3 c=b*(vec3(1.55,1.08,.68)*dif+mix(vec3(.16,.14,.13),vec3(.30,.42,.66),sky_)+flashLight(wp)*3.);
  float fr=pow(1.-max(dot(N,v),0.),4.);
  vec3 env=r.y>0.?skyCol(r):mix(skyCol(vec3(r.x,0.,r.z)),vec3(.09,.10,.11),smoothstep(0.,.35,-r.y));
  c=mix(c,env,clamp((.05+.55*fr)*spc,0.,.95));
  c+=vec3(1.,.82,.58)*(pow(max(dot(r,sun),0.),24.)*.35+pow(max(dot(r,sun),0.),220.)*2.2)*spc;
  c+=vec3(2.6,.7,.1)*hole*dmg*step(.92,hash(cell+44.))*(.5+.5*noise(vec2(time*14.,rh*40.)));
  gl_FragColor=vec4(fogIt(c,wp),1.); }`;
let jetCount = 0;
export function createJetModel(scene, [body, accent, belly]) {
  const dmg = { value: .25 }, jid = { value: jetCount++ * 1.37 };
  const jm = (c, spec = .55, panels = 1) => mat(jetFrag, { dmg, jid, base: { value: new THREE.Vector3(...c) }, spec: { value: spec }, panels: { value: panels } }, { side: THREE.DoubleSide });
  const g = new THREE.Group(), mb = jm(body), ma = jm(accent, .6, .4), dk = jm([.035, .035, .042], .5, 0), metal = jm([.16, .13, .11], 1.4, 0),
    glass = jm([.09, .055, .015], 1.7, 0), white = jm(belly, .5, .3);
  const parts = new Map(), add = (geo, m, x = 0, y = 0, z = 0) => { geo.translate(x, y, z); if (!parts.has(m)) parts.set(m, []); parts.get(m).push(geo); };
  add(loft([[9.8, .02, .02, -.05, 1], [8.8, .26, .22, -.03, 1], [7, .58, .46, 0, 1], [5, .82, .66, .04, .95], [2.6, 1.05, .76, .05, .85], [0, 1.45, .7, 0, .65], [-3, 1.6, .62, 0, .6], [-6, 1.45, .55, 0, .65], [-7.6, 1.2, .5, 0, .75]]), mb);
  add(loft([[-7.6, 1.2, .5, 0, .75], [-7.9, .9, .3, 0, .8]]), dk);
  add(loft([[6.4, .02, .02, .42, 1], [5.6, .38, .36, .52, 1], [4.3, .55, .66, .55, 1], [3, .55, .62, .55, 1], [1.6, .4, .4, .55, 1], [.2, .05, .05, .6, 1]]), glass);
  add(new THREE.TorusGeometry(.58, .045, 6, 20, Math.PI).rotateY(Math.PI / 2), dk, 4.6, .58, 0);
  add(loft([[1.8, .16, .2, .9, 1], [-2, .3, .3, .7, 1], [-6.8, .12, .14, .55, 1]], 12), mb);
  add(new THREE.CylinderGeometry(.025, .03, 1.6, 6).rotateZ(Math.PI / 2), metal, 10.4, -.05, 0);
  for (const s of [-1, 1]) {
    add(foil(3.6, 9.2, -3.9, 1.9, [0, 0, s * 6.6], .3), mb, 0, -.05, s * .9);
    add(foil(6.6, 4.2, 2.6, .4, [0, 0, s * 1.5], .1), mb, 0, .12, s * .75);
    add(foil(-5.0, 3.0, -7.9, 1.1, [0, 0, s * 3.1], .14), mb, 0, -.1, s * 1.2);
    add(foil(-2.8, 4.2, -6.7, 1.6, [0, 2.9, s * 1.25], .14), mb, 0, .42, s * 1.05);
    add(foil(-5.55, 2.25, -6.7, 1.6, [0, .85, s * .366], .17), ma, 0, 2.473, s * 1.934);
    add(foil(-3.0, 2.2, -4.0, 1.0, [0, 0, s * 1.6], .34), ma, 0, -.02, s * 5.0);
    add(loft([[2.6, .5, .42, -.55, .45], [.5, .58, .5, -.55, .5], [-3, .6, .48, -.42, .65], [-7, .56, .46, -.1, .9], [-8, .56, .52, 0, 1]], 20), mb, 0, 0, s * .98);
    add(loft([[2.62, .42, .34, -.55, .45], [2.3, .3, .24, -.55, .5]], 20), dk, 0, 0, s * .98);
    add(new THREE.CylinderGeometry(.56, .42, 1.25, 18, 1, true).rotateZ(Math.PI / 2), metal, -8.6, 0, s * .66);
    add(new THREE.CircleGeometry(.4, 18).rotateY(-Math.PI / 2), dk, -8.3, 0, s * .66);
    for (const [zz, len] of [[3.4, 3.6], [5.0, 3.0], [7.55, 3.2]]) {
      const y = zz > 7 ? -.05 : -.55;
      if (zz < 7) add(new THREE.BoxGeometry(1.6, .35, .08), mb, -2.4, -.3, s * zz);
      add(new THREE.CylinderGeometry(.13, .13, len, 10).rotateZ(Math.PI / 2), white, -3.6, y, s * zz);
      add(new THREE.ConeGeometry(.13, .5, 10).rotateZ(-Math.PI / 2), dk, -3.6 + len / 2 + .25, y, s * zz);
      for (const q of [Math.PI / 4, -Math.PI / 4]) add(new THREE.BoxGeometry(.45, .03, .72).rotateX(q), ma, -3.6 - len / 2 + .35, y, s * zz);
    }
    add(new THREE.SphereGeometry(.09, 8, 6), mat(`void main(){ gl_FragColor=vec4(${s > 0 ? '.2,2.4,.5' : '2.6,.2,.15'},1.); }`), -3.9, 0, s * 7.5);
  }
  const flames = [];
  for (const s of [-1, 1]) for (const [r, len, c] of [[.46, 6.5, [1.15, .42, .13]], [.3, 3.4, [.75, .85, 1.6]]]) {
    const geo = new THREE.CylinderGeometry(r * .15, r, len, 18, 12, true).rotateZ(Math.PI / 2).translate(-len / 2, 0, 0);
    const p = geo.attributes.position, cols = []; for (let i = 0; i < p.count; i++) cols.push(-p.getX(i) / len, 0, 0);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = mat(`uniform vec3 base; void main(){ float k=clamp(col.r,0.,1.); vec3 v=normalize(cameraPosition-wp);
      float core=.25+.75*abs(dot(normalize(n),v)); float diamonds=1.+.7*pow(max(0.,sin(k*26.-1.)),6.)*(1.-k);
      gl_FragColor=vec4(base*(1.9-1.3*k)*diamonds*(.85+.3*noise(vec2(k*14.-time*60.,time*9.))),(1.-k)*(1.-k*.5)*core); }`,
      { base: { value: new THREE.Vector3(...c) } }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true });
    const o = new THREE.Mesh(geo, m); o.position.set(-9.1, 0, s * .66); g.add(o); flames.push(o);
  }
  for (const [m, list] of parts) g.add(new THREE.Mesh(mergeGeometries(list.map(geo => { const out = geo.index ? geo.toNonIndexed() : geo; out.deleteAttribute('uv'); return out; })), m));
  g.userData.flames = flames; g.userData.dmg = dmg; scene.add(g); return g;
}

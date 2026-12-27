import * as THREE from 'three';
export const SUN = new THREE.Vector3(.83, .34, -.45).normalize();
// baked tiling fbm: far cheaper on phones than computing noise per pixel
function noiseTexture(n = 256) {
  const data = new Uint8Array(n * n * 4), rnd = (i, j, p) => { const s = Math.sin((i % p) * 127.1 + (j % p) * 311.7 + p) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = .53;
    for (let p = 8; p <= 64; p *= 2) { const fx = x / n * p, fy = y / n * p, i = fx | 0, j = fy | 0; let f = fx - i, g = fy - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
      v += a * ((rnd(i, j, p) * (1 - f) + rnd(i + 1, j, p) * f) * (1 - g) + (rnd(i, j + 1, p) * (1 - f) + rnd(i + 1, j + 1, p) * f) * g); a *= .5; }
    data.set([v * 255, v * 255, v * 255, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const uni = { sun: { value: SUN }, time: { value: 0 }, flash: { value: new THREE.Vector4(0, -999, 0, 0) }, noiseMap: { value: noiseTexture() } };
export const COMMON = `
uniform vec3 sun; uniform float time; uniform vec4 flash; uniform sampler2D noiseMap;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float fbm(vec2 p){ return texture2D(noiseMap,p/8.).r; }
float noise(vec2 p){ return texture2D(noiseMap,p/16.).r*1.6-.3; }
vec3 skyCol(vec3 d){
  float h=clamp(d.y,0.,1.), s=max(dot(d,sun),0.);
  vec3 c=mix(vec3(.80,.66,.62),vec3(.27,.45,.72),pow(h,.45)); c=mix(c,vec3(.07,.16,.38),smoothstep(.3,1.,h));
  c+=vec3(1.,.50,.20)*pow(s,6.)*.45*(1.-h*.7)+vec3(1.,.75,.45)*pow(s,80.)*.55+vec3(1.,.95,.82)*smoothstep(.9993,.9998,s)*4.;
  return c;
}
vec3 fogIt(vec3 c, vec3 wp){
  vec3 v=wp-cameraPosition; float dist=length(v); vec3 d=v/dist;
  float f=1.-exp(-dist*.00019*(1.+1.2*exp(-max(wp.y,0.)/140.)));
  return mix(c,skyCol(normalize(vec3(d.x,max(d.y,.015),d.z))),max(f,smoothstep(3800.,5200.,dist)));
}
float canyonLift(float x){ return 1.+.75*smoothstep(25500.,26700.,x)*(1.-smoothstep(35500.,36500.,x)); }
vec3 flashLight(vec3 wp){ float d=distance(wp,flash.xyz); return vec3(1.,.55,.2)*flash.w/(1.+d*d/1500.); }
`;
const VS = `varying vec2 vuv; varying vec3 op; varying vec3 wp; varying vec3 n; varying vec3 col;
void main(){ vec4 p=vec4(position,1.); vec3 nn=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
#endif
 vuv=uv; op=position; wp=(modelMatrix*p).xyz; n=normalize(mat3(modelMatrix)*nn);
#ifdef USE_COLOR
 col=color;
#else
 col=vec3(1.);
#endif
#ifdef USE_INSTANCING_COLOR
 col*=instanceColor;
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
export const mat = (frag, extra = {}, opts = {}) => new THREE.ShaderMaterial({ uniforms: { ...uni, ...extra }, vertexShader: VS,
  fragmentShader: `varying vec2 vuv; varying vec3 op; varying vec3 wp; varying vec3 n; varying vec3 col;\n${COMMON}\n${frag}`, ...opts });

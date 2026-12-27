import * as THREE from 'three';
import { uni, COMMON } from './shaders.js';
// one instanced billboard batch: clouds, vapour, smoke (normal) or fire (additive)
export function puffBatch(scene, max, additive) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2);
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  const off = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage), rgba = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('off', off); g.setAttribute('rgba', rgba);
  const m = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 off; attribute vec4 rgba; varying vec4 c; varying vec2 u; varying vec3 wp; varying float seed;
      void main(){ c=rgba; u=uv*2.-1.; seed=fract(off.w*7.31); wp=off.xyz; vec4 mv=viewMatrix*vec4(off.xyz,1.); mv.xy+=position.xy*off.w; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec4 c; varying vec2 u; varying vec3 wp; varying float seed; ${COMMON}
      void main(){ float r=length(u); if(r>1.) discard;
        float a=smoothstep(1.,.15,r+(noise(u*2.6+seed*40.)-.5)*.9)*c.a; a*=smoothstep(3.,25.,distance(wp,cameraPosition));
        vec3 col=c.rgb; ${additive ? '' : 'col*=.85+.3*(u.y*.5+.5); col=fogIt(col,wp);'}
        gl_FragColor=vec4(col,a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = additive ? 3 : 2; scene.add(mesh);
  const list = [];
  const d2 = (e, c) => (e[0] - c.x) ** 2 + (e[1] - c.y) ** 2 + (e[2] - c.z) ** 2;
  return {
    add(p, size, c, a) { if (a > .004 && list.length < max) list.push([p.x, p.y, p.z, size, c[0], c[1], c[2], a]); },
    flush(cam) {
      if (!additive) list.sort((a, b) => d2(b, cam) - d2(a, cam));
      list.forEach((e, i) => { off.array.set([e[0], e[1], e[2], e[3]], i * 4); rgba.array.set([e[4], e[5], e[6], e[7]], i * 4); });
      g.instanceCount = list.length; off.needsUpdate = rgba.needsUpdate = true; list.length = 0;
    },
  };
}

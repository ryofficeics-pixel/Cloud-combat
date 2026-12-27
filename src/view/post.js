import * as THREE from 'three';
import { uni } from './shaders.js';
// HDR target -> bloom pyramid -> grade. On the low tier the scene goes straight to the grade.
export function createPost(renderer) {
  const rt = (depth) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth });
  const main = rt(true), levels = [4, 8, 16].map(k => ({ k, a: rt(false), b: rt(false) }));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const pm = (frag, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; ' + frag });
  const down = pm(`uniform sampler2D a; uniform vec2 px; uniform float thr;
    vec3 s(vec2 o){ vec3 c=texture2D(a,u+o*px).rgb; float l=max(c.r,max(c.g,c.b)); return c*max(l-thr,0.)/max(l,1e-4); }
    void main(){ gl_FragColor=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25,1.); }`, { a: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
  const comp = pm(`uniform sampler2D a,b0,b1,b2; uniform float time, kick, punch, bloom;
    void main(){ vec2 d=u-.5; vec2 ca=d*kick*.006;
      vec3 c=vec3(texture2D(a,u-ca).r,texture2D(a,u).g,texture2D(a,u+ca).b);
      c+=min(texture2D(b0,u).rgb*.4+texture2D(b1,u).rgb*.35+texture2D(b2,u).rgb*.35,vec3(1.1))*bloom; c*=1.+.35*punch;
      c=mix(c,(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14)*1.12,.62);
      c=pow(clamp(c,0.,1.),vec3(.88)); c=mix(c,c*c*(3.-2.*c),.18);
      c*=1.-.5*smoothstep(.25,.85,dot(d,d)*1.7);
      gl_FragColor=vec4(c,1.); }`, { a: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, time: uni.time, kick: { value: 0 }, punch: { value: 0 }, bloom: { value: .5 } });
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  return {
    comp,
    setSize(w, h) { main.setSize(w, h); for (const l of levels) { l.a.setSize(w / l.k | 0 || 1, h / l.k | 0 || 1); l.b.setSize(w / l.k | 0 || 1, h / l.k | 0 || 1); } },
    render(world, camera, low) {
      renderer.setRenderTarget(main); renderer.render(world, camera);
      comp.uniforms.bloom.value = low ? 0 : .6;
      if (!low) {
        let src = main;
        levels.forEach((l, i) => { down.uniforms.a.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.thr.value = i ? 0 : .92; pass(down, l.a);
          down.uniforms.a.value = l.a.texture; down.uniforms.px.value.set(1.5 / l.a.width, 1.5 / l.a.height); down.uniforms.thr.value = 0; pass(down, l.b); src = l.b; comp.uniforms['b' + i].value = l.b.texture; });
      }
      comp.uniforms.a.value = main.texture; pass(comp, null);
    },
  };
}

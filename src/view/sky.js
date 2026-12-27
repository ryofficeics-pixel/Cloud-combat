import * as THREE from 'three';
import { mat } from './shaders.js';
export function createSkyAndSea(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(15000, 32, 16), mat(`void main(){
    vec3 d=normalize(wp-cameraPosition); vec3 c=skyCol(d);
    if(d.y>.01){ vec2 q=d.xz/(d.y+.08); float cl=smoothstep(.48,.85,fbm(q*1.6+vec2(3.,time*.004))+.25*fbm(q*6.)-.1);
      c=mix(c,mix(vec3(.62,.50,.58),vec3(1.,.78,.58),pow(max(dot(d,sun),0.),3.)+.25),cl*.65*smoothstep(.01,.12,d.y)); }
    gl_FragColor=vec4(c,1.); }`, {}, { side: THREE.BackSide, depthWrite: false }));
  sky.renderOrder = -10;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), mat(`
    float wv(vec2 p){ return noise(p*.035+time*vec2(.35,.2))*1.6+noise(p*.11-time*vec2(.5,.7))*.6; }
    void main(){
      vec2 p=wp.xz; float dist=length(wp-cameraPosition), e=.9; float h=wv(p);
      vec3 N=normalize(vec3(-(wv(p+vec2(e,0))-h)/e*2.2,1.,-(wv(p+vec2(0,e))-h)/e*2.2));
      N=normalize(mix(N,vec3(0,1,0),smoothstep(300.,4000.,dist)*.85));
      vec3 v=normalize(wp-cameraPosition), r=reflect(v,N); r.y=abs(r.y);
      float fr=.03+.97*pow(1.-max(dot(-v,N),0.),5.);
      vec3 c=mix(vec3(.015,.075,.12),vec3(.03,.16,.19),h*.4);
      c=mix(c,skyCol(r),fr)+vec3(1.,.7,.4)*pow(max(dot(r,sun),0.),220.)*2.;
      gl_FragColor=vec4(fogIt(c+flashLight(wp),wp),1.); }`));
  scene.add(sky, sea);
  return { update(cam) { sky.position.copy(cam); sea.position.set(cam.x, 0, cam.z); } };
}

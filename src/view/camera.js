import * as THREE from 'three';
import { forward } from '../sim/flight.js';
import { height } from '../sim/terrain.js';
export function createChaseCamera() {
  const camera = new THREE.PerspectiveCamera(62, 2, 1, 20000), f = new THREE.Vector3(), target = new THREE.Vector3();
  let snap = true, roll = 0;
  return {
    camera,
    reset() { snap = true; },
    update(jet, dt, t, cockpit = false) {
      f.copy(forward(jet));
      target.copy(jet.pos).addScaledVector(f, cockpit ? 6 : -27); target.y += cockpit ? 1.4 : 7;
      target.y = Math.max(target.y, height(target.x, target.z) + 4, 3);
      if (snap || cockpit) { camera.position.copy(target); snap = false; }
      // follow tightly along the flight direction, loosely across it
      else camera.position.addScaledVector(jet.vel, dt).lerp(target, 1 - Math.exp(-6 * dt));
      roll += (jet.roll * (cockpit ? 1 : .4) - roll) * (1 - Math.exp(-5 * dt));
      const shake = jet.alive ? Math.max(0, (60 - jet.pos.y) / 60) * .25 + Math.max(0, (jet.speed - 260) / 60) * .12 : 0;
      camera.position.y += Math.sin(t * 61) * shake; camera.position.x += Math.sin(t * 47) * shake;
      camera.lookAt(target.copy(jet.pos).addScaledVector(f, 40));
      camera.rotateZ(-roll);
      const fov = 62 + (jet.speed - 180) * .07;
      if (Math.abs(camera.fov - fov) > .1) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}

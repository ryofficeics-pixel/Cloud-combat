import * as THREE from 'three';
import { createJet, stepFlight, forward } from './sim/flight.js';
import { advance } from './sim/loop.js';
import { centre } from './sim/terrain.js';
import { hash } from './sim/math.js';
import { createTouch } from './ui/touch.js';
import { bindControls } from './ui/controls.js';
import { uni } from './view/shaders.js';
import { createSkyAndSea } from './view/sky.js';
import { createWorld } from './view/world.js';
import { createJetModel, LIVERY } from './view/jet.js';
import { createChaseCamera } from './view/camera.js';
import { createPost } from './view/post.js';
import { createGovernor } from './view/quality.js';
import { puffBatch } from './view/puffs.js';

const $ = id => document.getElementById(id);
const fail = text => { $('overlay').hidden = false; $('message').textContent = text; $('hint').textContent = 'Tap to reload'; $('overlay').onclick = () => location.reload(); };

function boot() {
  const canvas = $('view');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch { fail('This device cannot run 3D graphics (WebGL 2).'); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fail('Graphics were interrupted.'); });

  const scene = new THREE.Scene(), sky = createSkyAndSea(scene), world = createWorld(scene), chase = createChaseCamera(), post = createPost(renderer), governor = createGovernor();
  const model = createJetModel(scene, LIVERY.hero);
  const smoke = puffBatch(scene, 1500, false), fire = puffBatch(scene, 400, true);
  const clouds = Array.from({ length: 420 }, (_, i) => ({ x: -600 + hash(i, 1) * 8000, y: 520 + hash(i, 3) * 160 + (i % 7 ? 0 : 320), z: (hash(i, 2) - .5) * 2200, s: 55 + 60 * hash(i, 7), a: .45 + .3 * hash(i, 4) }));
  const touch = createTouch({ width: 1, height: 1, buttons: {} }), controls = bindControls(touch, $('controls'));

  const startX = +(new URLSearchParams(location.search).get('x') || 0);
  let jet, trail, state = 'title', acc = 0, last = performance.now(), t = 0;
  const spawn = () => { jet = createJet({ x: startX, z: centre(startX), y: startX > 15000 ? 260 : 700 }); trail = []; chase.reset(); touch.reset(); };
  spawn();

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5) * governor.scale;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); post.setSize(w * dpr | 0, h * dpr | 0);
    chase.camera.aspect = w / h; chase.camera.updateProjectionMatrix(); controls.layout(w, h);
  }
  addEventListener('resize', resize); resize();
  world.update(jet.pos.x, 99);

  const show = (message, hint) => { $('overlay').hidden = false; $('message').textContent = message; $('hint').textContent = hint; };
  const hide = () => { $('overlay').hidden = true; };
  show('VALLEY ACE', 'Tap to fly');
  $('overlay').onclick = () => {
    if (lost) return location.reload();
    if (state === 'dead') spawn();
    state = 'play'; hide(); last = performance.now(); acc = 0;
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const pause = () => { if (state === 'play') { state = 'paused'; touch.reset(); show('PAUSED', 'Tap to resume'); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  $('pause').onclick = pause;
  const portrait = matchMedia('(orientation: portrait)');
  const orient = () => { $('rotate').hidden = !portrait.matches; if (portrait.matches) pause(); };
  portrait.addEventListener('change', orient); orient();

  const nose = new THREE.Matrix4(), r = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  function draw(dt, input) {
    f.copy(forward(jet)); r.crossVectors(f, up).normalize(); u.crossVectors(r, f);
    q.setFromAxisAngle(f, jet.roll); r.applyQuaternion(q); u.applyQuaternion(q);
    model.visible = jet.alive; model.position.copy(jet.pos); model.quaternion.setFromRotationMatrix(nose.makeBasis(f, u, r));
    for (const flame of model.userData.flames) flame.scale.x = .35 + input.throttle + .1 * hash(t * 60 | 0, 1);
    if (state === 'play' && jet.alive) { trail.unshift({ p: [-1, 1].map(s => model.position.clone().addScaledVector(f, -5.5).addScaledVector(r, s * 7.4)), t }); trail.length = Math.min(trail.length, 70); }
    for (const e of trail) { const age = t - e.t; for (const p of e.p) smoke.add(p, .3 + age * 1.1, [.95, .93, .92], .2 * (1 - age / 1.1)); }
    for (const c of clouds) if (Math.abs(c.x - jet.pos.x) < 3000) smoke.add(c, c.s, [.93, .80, .76], c.a);
    chase.update(jet, dt, t);
    uni.time.value = t; sky.update(chase.camera.position);
    smoke.flush(chase.camera.position); fire.flush(chase.camera.position);
    post.render(scene, chase.camera, governor.low);
    $('speed').textContent = Math.round(jet.speed * 3.6); $('alt').textContent = Math.max(0, Math.round(jet.pos.y)); $('warning').textContent = jet.warning;
  }

  renderer.setAnimationLoop(now => {
    if (lost) return;
    const elapsed = Math.min((now - last) / 1000, 1); last = now;
    const input = touch.input(); controls.draw();
    if (state === 'play') {
      const a = advance(acc, elapsed); acc = a.acc;
      for (let i = 0; i < a.steps; i++) { stepFlight(jet, input, 1 / 60); t += 1 / 60; }
      if (governor.frame(elapsed * 1000)) resize();
      if (!jet.alive) { state = 'dead'; touch.reset(); show('CRASHED', 'Tap to retry'); }
    }
    world.update(jet.pos.x, 1, governor.low ? 350 : 700);
    draw(elapsed, input);
  });
  window.__game = { get jet() { return jet; }, world, governor };
}
boot();

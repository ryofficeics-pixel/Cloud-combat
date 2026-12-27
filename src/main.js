import * as THREE from 'three';
import { createJet, forward } from './sim/flight.js';
import { createCombat, stepCombat } from './sim/mission.js';
import { createHud } from './ui/hud.js';
import { grade } from './ui/screens.js';
import { createAudio } from './audio/audio.js';
import { createEffects } from './view/effects.js';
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
import { createSmoother } from './view/smooth.js';
import { createPost } from './view/post.js';
import { createGovernor } from './view/quality.js';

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

  const scene = new THREE.Scene(), sky = createSkyAndSea(scene), world = createWorld(scene), chase = createChaseCamera(), post = createPost(renderer), governor = createGovernor(), smoother = createSmoother();
  const moving = () => [combat.player, ...combat.bandits.map(b => b.jet), ...combat.missiles];
  const model = createJetModel(scene, LIVERY.hero);
  const foes = [0, 1, 2].map(() => createJetModel(scene, LIVERY.bandit));
  const effects = createEffects(scene), { smoke, fire } = effects, hud = createHud($('hud')), audio = createAudio();
  const clouds = Array.from({ length: 420 }, (_, i) => ({ x: -600 + hash(i, 1) * 8000, y: 520 + hash(i, 3) * 160 + (i % 7 ? 0 : 320), z: (hash(i, 2) - .5) * 2200, s: 55 + 60 * hash(i, 7), a: .45 + .3 * hash(i, 4) }));
  const touch = createTouch({ width: 1, height: 1, buttons: {} }), controls = bindControls(touch, $('controls'));

  const startX = +(new URLSearchParams(location.search).get('x') || 0);
  let combat, jet, trail, state = 'title', acc = 0, last = performance.now(), t = 0, difficulty = 'normal', cockpit = false, endTimer = 0, tilt = null, tiltZero = null;
  const spawn = () => { combat = createCombat(difficulty, startX); jet = combat.player; trail = []; effects.reset(); chase.reset(); touch.reset(); endTimer = 0; };
  spawn();

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5) * governor.scale;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); post.setSize(w * dpr | 0, h * dpr | 0);
    chase.camera.aspect = w / h; chase.camera.updateProjectionMatrix(); controls.layout(w, h); hud.resize(w, h);
  }
  addEventListener('resize', resize); resize();
  world.update(jet.pos.x, 99);

  const show = (message, hint, menu = false) => { $('overlay').hidden = false; $('message').textContent = message; $('hint').textContent = hint; $('menu').hidden = !menu; };
  const hide = () => { $('overlay').hidden = true; };
  show('VALLEY ACE', 'Tap to fly. Shoot down three aces.', true);
  $('difficulty').onclick = e => { e.stopPropagation(); difficulty = difficulty === 'normal' ? 'hard' : 'normal'; $('difficulty').textContent = `Difficulty: ${difficulty}`; };
  $('tilt').onclick = async e => {
    e.stopPropagation();
    if (tilt) { tilt = null; removeEventListener('deviceorientation', onTilt); $('tilt').textContent = 'Tilt: off'; return; }
    if ((await window.DeviceOrientationEvent?.requestPermission?.()) === 'denied') return;
    tilt = { turn: 0, pitch: 0 }; tiltZero = null; addEventListener('deviceorientation', onTilt); $('tilt').textContent = 'Tilt: on';
  };
  function onTilt(e) {
    if (!tilt || e.beta == null) return;
    const flip = (screen.orientation?.angle ?? window.orientation) === 90 ? 1 : -1;
    const roll = e.beta * flip, pitch = -e.gamma * flip; tiltZero ??= pitch;
    tilt = { turn: Math.max(-1, Math.min(1, roll / 25)), pitch: Math.max(-1, Math.min(1, (pitch - tiltZero) / 20)) };
  }
  $('overlay').onclick = () => {
    if (lost) return location.reload();
    if (state === 'over') spawn(); else if (state === 'title') { if (difficulty !== combat.difficulty) spawn(); }
    state = 'play'; tiltZero = null; hide(); audio.resume(); last = performance.now(); acc = 0;
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const pause = () => { if (state === 'play') { state = 'paused'; touch.reset(); audio.suspend(); show('PAUSED', 'Tap to resume'); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  $('pause').onclick = pause;
  // iOS can interrupt audio without hiding the page: any touch brings it back
  addEventListener('pointerdown', () => { if (state === 'play') audio.resume(); });
  $('camera').onclick = () => { cockpit = !cockpit; chase.reset(); };
  const portrait = matchMedia('(orientation: portrait)');
  const orient = () => { $('rotate').hidden = !portrait.matches; if (portrait.matches) pause(); };
  portrait.addEventListener('change', orient); orient();

  const nose = new THREE.Matrix4(), r = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  function draw(dt, input) {
    f.copy(forward(jet)); r.crossVectors(f, up).normalize(); u.crossVectors(r, f);
    q.setFromAxisAngle(f, jet.roll); r.applyQuaternion(q); u.applyQuaternion(q);
    model.visible = jet.alive && !cockpit; model.position.copy(jet.pos); model.quaternion.setFromRotationMatrix(nose.makeBasis(f, u, r));
    model.userData.dmg.value = .2 + .8 * (1 - jet.health / 100);
    combat.bandits.forEach((b, i) => { const m = foes[i], j = b.jet; m.visible = j.alive; if (!j.alive) return;
      const bf = new THREE.Vector3().copy(forward(j)), br = new THREE.Vector3().crossVectors(bf, up).normalize(), bu = new THREE.Vector3().crossVectors(br, bf); q.setFromAxisAngle(bf, j.roll); br.applyQuaternion(q); bu.applyQuaternion(q);
      m.position.copy(j.pos); m.quaternion.setFromRotationMatrix(nose.makeBasis(bf, bu, br)); m.userData.dmg.value = .25 + .75 * (1 - j.health / 100);
      for (const p of [-1, 1]) for (let k = 1; k < 9; k++) smoke.add(m.position.clone().addScaledVector(bf, -6 - k * 9).addScaledVector(br, p * 7), .4 + k * .2, [.95, .93, .92], .16 * (1 - k / 9)); });
    q.setFromAxisAngle(f, jet.roll);
    for (const flame of model.userData.flames) flame.scale.x = .35 + input.throttle + .1 * hash(t * 60 | 0, 1);
    if (state === 'play' && jet.alive) { trail.unshift({ p: [-1, 1].map(s => model.position.clone().addScaledVector(f, -5.5).addScaledVector(r, s * 7.4)), t }); trail.length = Math.min(trail.length, 70); }
    for (const e of trail) { const age = t - e.t; for (const p of e.p) smoke.add(p, .3 + age * 1.1, [.95, .93, .92], .2 * (1 - age / 1.1)); }
    for (const c of clouds) if (Math.abs(c.x - jet.pos.x) < 3000) smoke.add(c, c.s, [.93, .80, .76], c.a);
    effects.update(state === 'paused' ? 0 : dt, combat, governor.low);
    chase.update(jet, dt, t, cockpit);
    const blast = Math.min(effects.blast, 1.5), jit = (a, b) => Math.sin(t * a + b) * .6 + Math.sin(t * a * 1.73 + b * 2) * .4;
    chase.camera.rotateZ(jit(71, 1) * blast * .03); chase.camera.rotateX(jit(83, 2) * blast * .02); chase.camera.rotateY(jit(64, 3) * blast * .02);
    post.comp.uniforms.kick.value = blast; post.comp.uniforms.punch.value = blast * blast * .3;
    chase.camera.updateMatrixWorld();
    uni.time.value = t; sky.update(chase.camera.position);
    smoke.flush(chase.camera.position); fire.flush(chase.camera.position);
    post.render(scene, chase.camera, governor.low);
    hud.draw(state === 'title' ? null : combat, chase.camera, cockpit);
    $('speed').textContent = Math.round(jet.speed * 3.6); $('alt').textContent = Math.max(0, Math.round(jet.pos.y)); $('warning').textContent = jet.warning;
  }

  renderer.setAnimationLoop(now => {
    if (lost) return;
    const elapsed = Math.min((now - last) / 1000, 1); last = now;
    const input = touch.input(); controls.draw();
    if (tilt && ![...touch.pointers.values()].some(p => p.stick)) Object.assign(input, tilt);
    if (state === 'play') {
      const a = advance(acc, elapsed); acc = a.acc;
      for (let i = 0; i < a.steps; i++) { smoother.capture(moving()); const events = stepCombat(combat, input, 1 / 60); effects.handle(events, jet); audio.handle(events, jet); t += 1 / 60; }
      if (governor.frame(elapsed * 1000)) resize();
      if (combat.status !== 'playing') {
        t += a.steps ? 0 : elapsed; endTimer += elapsed;
        if (endTimer > 2.5) { state = 'over'; touch.reset();
          const secs = Math.round(combat.time);
          if (combat.status === 'won') show('MISSION COMPLETE', `Grade ${grade(secs, combat.hits)} · ${secs}s · hits taken ${combat.hits}. Tap to fly again.`);
          else show('SHOT DOWN', `Aces downed ${combat.kills}/3. Tap to retry.`); }
      }
    }
    audio.frame(jet, combat);
    world.update(jet.pos.x, 1, governor.low ? 350 : 700);
    const restore = smoother.apply(moving(), state === 'play' ? acc * 60 : 1);
    draw(elapsed, input);
    restore();
  });
  window.__game = { get jet() { return jet; }, get combat() { return combat; }, world, governor };
}
boot();

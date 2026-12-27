// all sound is synthesised with WebAudio; the music is a small step sequencer
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function createAudio() {
  let ctx, master, noise, engine, wind, step = 0, nextNote = 0;
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createDynamicsCompressor(); const out = ctx.createGain(); out.gain.value = .8; master.connect(out).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq, gain) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain; s.connect(f).connect(g).connect(master); s.start(); return { f, g }; };
    engine = loop('lowpass', 500, 0); wind = loop('bandpass', 900, 0);
  }
  function burst(dur, type, freq, gain, when = 0) {
    const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur);
  }
  function tone(freq, dur, gain, type = 'sine', when = 0, to = freq) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
  }
  const boom = (v) => { tone(110, 1.8, .9 * v, 'sine', 0, 28); burst(1.6, 'lowpass', 500, .9 * v); burst(.2, 'highpass', 1500, .5 * v); burst(1, 'lowpass', 350, .5 * v, .22); };
  const roots = [38, 34, 41, 36], chords = [[62, 65, 69], [58, 62, 65], [60, 65, 69], [60, 64, 67]];
  function music() {
    while (nextNote < ctx.currentTime + .25) {
      const bar = (step / 16 | 0) % 8, c = bar >> 1, s = step % 16, when = Math.max(0, nextNote - ctx.currentTime);
      tone(hz(chords[c][[0, 1, 2, 1][s % 4]] + (s % 8 >= 4 ? 12 : 0)), .11, s % 4 ? .02 : .035, 'sawtooth', when);
      if (s === 0) tone(hz(roots[c]), 1.9, .09, 'triangle', when);
      if ([0, 6, 8, 12, 14].includes(s)) { tone(110, .25, s % 8 ? .12 : .22, 'sine', when, 45); }
      step++; nextNote += .125;
    }
  }
  return {
    // must run inside a user gesture; also recovers from iOS interruptions
    resume() { if (!ctx) init(); if (ctx.state !== 'running') { ctx.resume(); nextNote = ctx.currentTime + .1; } },
    suspend() { ctx?.suspend(); },
    frame(jet, state) {
      if (!ctx || ctx.state !== 'running') return;
      const s = (jet.speed - 90) / 230;
      engine.f.frequency.value = 300 + 900 * s; engine.g.gain.value = jet.alive ? .18 + .22 * s : 0;
      wind.g.gain.value = jet.alive ? .03 + .06 * Math.max(0, 1 - jet.pos.y / 300) : 0;
      if (nextNote < ctx.currentTime - 1) nextNote = ctx.currentTime;
      music();
      if (!state || state.status !== 'playing') return;
      const p = state.player, frame = state.time * 60 | 0, a = state.arsenal;
      if (state.missiles.some(m => m.target === p)) { if (frame % 10 === 0) tone(1180, .07, .12, 'square'); }
      else if (a.lockProgress >= 1) { if (frame % 8 === 0) tone(1650, .05, .09); }
      else if (a.lockProgress > 0 && frame % 20 === 0) tone(1100, .05, .06);
    },
    handle(events, player) {
      if (!ctx) return;
      for (const e of events) {
        const near = o => 1 / (1 + Math.hypot(o.x - player.pos.x, o.y - player.pos.y, o.z - player.pos.z) / 300);
        if (e.type === 'gun') { burst(.09, 'lowpass', 2500, e.owner === player ? .35 : .5 * near(e.owner.pos)); }
        else if (e.type === 'launch' || e.type === 'incoming') burst(1.2, 'bandpass', 1200, .5 * near(e.owner.pos));
        else if (e.type === 'flare') for (let i = 0; i < 6; i++) burst(.2, 'highpass', 2500, .25, i * .12);
        else if (e.type === 'damage') { tone(520, .2, .25, 'square', 0, 180); burst(.15, 'highpass', 1800, .5); }
        else if (e.type === 'explosion') boom(.35 + near(e.pos));
        else if (e.type === 'hit' || e.type === 'burst') boom(.5 * near(e.pos));
      }
    },
  };
}

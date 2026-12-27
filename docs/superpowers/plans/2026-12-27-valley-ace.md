# Valley Ace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile browser air-combat mission, 1 vs 3, built from the dogfight demo.

**Architecture:** Pure simulation (`src/sim/`, no three.js, fixed 60 Hz step) drives a three.js view (`src/view/`) and DOM HUD (`src/ui/`). World is a streamed heightfield along +X.

**Tech Stack:** three.js, Vite, plain ESM, `node --test`, Playwright.

**Spec:** docs/superpowers/specs/2026-12-27-valley-ace-design.md

**Source to port:** `AI-VIDEO-STUDIO/demos/dogfight/{scene.js,flight.js,audio.py}`

## Global Constraints
- Phone, landscape, touch; 30 fps minimum mid-range, 60 where possible.
- No runtime dependency besides three.js.
- Original name, jets, music.
- 8 missiles, lock 1.2 s, 4 flare charges, health 100, difficulty Normal/Hard.
- Branch `claude/nifty-hopper-hufvnu`; deploy to Vercel (approved).

## Review Focus
- Tab hidden / call interrupts: game pauses, no time jump.
- Portrait orientation: rotate prompt, sim paused.
- Two or more thumbs, or a finger sliding off a button: no stuck stick or gun.
- WebGL context lost or unsupported: message with reload, not a black screen.
- Audio blocked until gesture, and iOS resume after interruption.

---

### Task 1: Flyable world (milestone 1, playtest)
**Files:** Create `package.json`, `index.html`, `vercel.json`, `src/main.js`, `src/sim/{terrain,flight,loop}.js`, `src/view/{world,trees,sky,jet,camera,post,quality}.js`, `src/ui/touch.js`; Test `test/{terrain,flight,loop,touch}.test.js`
**Produces:** `height(x,z):number`, `centre(x):number`; `createJet(state):Jet{pos,vel,yaw,pitch,roll,speed,health,alive}`; `stepFlight(jet, input, dt)`; `input={pitch,turn,throttle,gun,missile,flare}` (axes −1..1, throttle 0..1); `advance(acc, elapsed, step=1/60):{steps,acc}`
- [ ] Failing tests: speed stays within 90..320 m/s; no input → roll and pitch return to 0 within 2 s; `y<=height(x,z)` or `y<=0` → `alive=false`; `advance(0, 5)` gives `steps<=5`; `pointercancel` zeroes stick and releases buttons
- [ ] Implement; port terrain, sky, ocean, jet, bloom; trees and terrain streamed in chunks with 2 distance levels
- [ ] `quality.js`: scale render resolution 0.5–1 to hold frame time; low tier: no bloom, no antialias
- [ ] Portrait prompt, pause on `visibilitychange`, context-lost message
- [ ] `npm test` and `npm run build` pass; Playwright phone-landscape screenshot reviewed
- [ ] Commit, push, deploy preview, send link

### Task 2: Combat and AI (milestone 2)
**Files:** Create `src/sim/{weapons,ai,mission}.js`, `src/view/effects.js`; Test `test/{weapons,ai,mission}.test.js`
**Consumes:** `Jet`, `stepFlight`, `height`
**Produces:** `createCombat(difficulty)`, `stepCombat(state, input, dt):Event[]`; `lockProgress` 0..1; `think(bandit, player, dt):input`; `mission.status:'playing'|'won'|'lost'`, `zone:'clouds'|'ocean'|'forest'|'canyon'|'snow'|'finale'`
- [ ] Failing tests: lock reaches 1 after 1.2 s in cone, resets outside; missiles stop at 0 of 8; flare within 1.5 s of impact breaks tracking; gun overheats and recovers; AI never commands a path into terrain for 60 s in canyon; 3 kills → `won`; health 0 → `lost`; turning back → auto-turn
- [ ] Implement; port explosions, tracers, smoke, damage shader, shake
- [ ] Bot playthrough test reaches both `won` and `lost`
- [ ] Commit, push, deploy

### Task 3: HUD, flow, audio, polish (milestone 3)
**Files:** Create `src/ui/{hud,screens}.js`, `src/audio/{engine,sfx,music}.js`, `public/music.m4a`; Test `test/{hud,screens}.test.js`
**Consumes:** `createCombat`, `stepCombat`, events
**Produces:** `project(target, camera):{x,y,onScreen,angle}`; `grade(time, hits):'S'|'A'|'B'|'C'`
- [ ] Failing tests: target behind camera → `onScreen=false` with edge angle; retry resets ammo, health, zone; grade boundaries
- [ ] Implement radar, lock ring, arrows, gauges, warnings, title/pause/win/lose, cockpit toggle, tilt option
- [ ] WebAudio: engine, wind, guns, lock, warning, explosions; music loop exported from `audio.py`; resume on gesture
- [ ] All tests, build, screenshots; commit, push, deploy

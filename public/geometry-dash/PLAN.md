# Geometry Dash — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of the iconic rhythm-platformer **Geometry Dash** for D'Games.

## Day 1 — 60Hz Cube & Ship Engine, Orbs/Pads, Practice Mode, 2 Stages & Synth Beat (Complete)
- [x] True 60Hz fixed-timestep physics (`FIXED_DT = 1/60`) in a `960×540` logical stage (`48px` tile grid, `408 px/s` scroll speed).
- [x] Authentic **Cube Mode** (hold-to-auto-jump, `-670 px/s` jump impulse, `2650 px/s²` gravity, 90° airborne rotation with flat-landing snap) and **Ship Portal Mode** (hold to thrust up, release to dive, smooth velocity pitch, ceiling/floor glide).
- [x] Interactive level elements: forgiving inner-triangle spike hitboxes, solid block top-landings & side-crash detection, **Yellow Jump Pads**, mid-air **Yellow Jump Orbs**, **Ship/Cube Portals**, and shatter-particle death bursts.
- [x] **Practice Mode** with auto-placed green diamond checkpoints (`Z` place / `X` remove) and instant respawn.
- [x] 2 handcrafted stages (**Stereo Pulse** — Easy, **Neon Flight** — Normal with Ship portal sections), live progress % bar, attempt counter, and `localStorage` persistence.
- [x] Procedural 128 BPM Web Audio electronic synth beat + orb/portal/crash/clear SFX, desktop (`Space`/`Up`/`W`/Click) + full-screen mobile touch controls, and `visibilitychange` auto-pause.
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/geometry-dash.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Stage 3 (Gravity & Speed Portals + UFO Mode), 6 Icon Skins, Secret Coins & Smoke Testing (Planned)
- [ ] Add Stage 3 (**Polargeist Rush** — Hard) introducing **Gravity-Flip Portals** (blue/yellow upside-down cube), **Speed Portals** (`1.3×` turbo), and **UFO Hop Portal** (flappy mid-air hops!).
- [ ] Add 3 collectible **Secret Gold Coins** per stage (9 total) tucked on daring alternate jump/flight lines.
- [ ] Add 6 unlockable Cube icons & neon color themes unlocked via stage completion % & Secret Coins.
- [ ] Run automated 180-frame headless Node physics/portal smoke test + `node --check` verification.

# Geometry Dash — 2-Day Build Plan (Complete)

High-fidelity HTML5 Canvas recreation of the iconic rhythm-platformer **Geometry Dash** for D'Games.

## Day 1 — 60Hz Cube & Ship Engine, Orbs/Pads, Practice Mode, 2 Stages & Synth Beat (Complete)
- [x] True 60Hz fixed-timestep physics (`FIXED_DT = 1/60`) in a `960×540` logical stage (`48px` tile grid, `408 px/s` base scroll).
- [x] Authentic **Cube Mode** (hold-to-auto-jump, `-670 px/s` jump impulse, `2650 px/s²` gravity, 90° airborne rotation with flat-landing snap) and **Ship Portal Mode** (hold to thrust up, release to dive, smooth velocity pitch, ceiling/floor glide).
- [x] Interactive level elements: forgiving inner-triangle spike hitboxes, solid block top-landings & side-crash detection, **Yellow Jump Pads**, mid-air **Yellow Jump Orbs**, **Ship/Cube Portals**, and shatter-particle death bursts.
- [x] **Practice Mode** with auto-placed green diamond checkpoints (`Z` place / `X` remove) and instant respawn.
- [x] 2 initial stages (**Stereo Pulse** — Easy, **Neon Flight** — Normal with Ship portal sections), live progress % bar, attempt counter, and `localStorage` persistence.
- [x] Procedural Web Audio electronic synth beat (128 BPM / 148 BPM in turbo) + orb/portal/coin/crash/clear SFX, desktop + mobile touch controls, and `visibilitychange` auto-pause.
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/geometry-dash.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Stage 3 (Gravity & Speed Portals + UFO Mode), 6 Icon Skins, Secret Coins & Smoke Testing (Complete)
- [x] Added Stage 3 (**Polargeist Rush** — Hard) featuring **Gravity-Flip Portals** (upside-down ceiling cube physics), **Speed Portals** (`1.3×` turbo scroll & tempo boost), and **UFO Hop Portal** (tap-to-hop mid-air saucer physics).
- [x] Added 3 collectible **Secret Gold Coins** per stage (9 total) with live HUD coin pips (`●○○`), sparkle pickup particles, and persistent unlock tracking on stage clear.
- [x] Added 6 unlockable Cube icons & neon themes (**Classic**, **Cyber**, **Inferno**, **Galaxy**, **Hyper**, **Boss**) unlocked via Secret Coins.
- [x] Verified with `node --check` on catalog & inline script + 180-frame headless Node simulation smoke test on Stage 3.

# Paper.io 2 — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of **Paper.io 2** for D'Games (`public/paper-io/`).

## Day 1 — Smooth 360° Territory Engine, Flood-Fill Capture, AI Bots & Catalog Wiring
- [x] 60Hz fixed-timestep movement with smooth 360° analog steering (mouse cursor, touch virtual joystick, and WASD/Arrow keys) with authentic Paper.io 2 turning radius
- [x] Fast zero-GC typed-array (`180×180`) territory ownership grid with outside-in BFS flood-fill capture, 3D-extruded offscreen canvas rendering, and floating `+X.X%` capture popups
- [x] Exact ribbon trail-cutting combat, self-trail collision, outer circular wall boundary, confetti cube shatter explosions, and live kill feed
- [x] 7 autonomous rival AI bots (loop claiming, threat retreat, opportunistic trail hunting, wall avoidance, and safe respawning)
- [x] Live Top-5 territory leaderboard, `#1` floating Crown indicator, real-time corner minimap, procedural Web Audio SFX, `visibilitychange` auto-pause, and `localStorage` best % & kill stats
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/paper-io.svg`) and catalog registration in `public/assets/dgames-home.js`

## Day 2 — Game Modes, Unlockable Cube Skins, Arena Power-Ups & 100% Victory Polish
- [x] **3 Game Modes**: *Classic Arena* (standard map), *Small Map Frenzy* (compact high-action circular arena), and *Turbo Speed* (1.35× velocity & tighter turns)
- [x] **8 Unlockable Cube Skins**: Classic, Neon, Sunset, Cyber, Ninja, Pixel, Galaxy, and Gold Crown (unlocked via territory % / kill milestones and persisted in `localStorage`)
- [x] **Arena Power-Up Orbs**: Collectible orbs for *Speed Boost* (5s burst), *Trail Shield* (absorbs 1 rival trail cut), and *Wide Brush* (extra-wide capture trail) with live HUD badges
- [x] **100% Full Map Victory Celebration** with confetti fountain, fanfare, and Crowned Champion badge
- [x] Headless Node smoke test covering modes, skins & power-ups + PR finalization

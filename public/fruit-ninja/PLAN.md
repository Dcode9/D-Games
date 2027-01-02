# Fruit Ninja — 2-Day Build Plan

High-fidelity HTML5 Canvas slicing physics recreation of **Fruit Ninja** for D'Games (`public/fruit-ninja/`).

## Day 1 — Classic Dojo Mode, Parabolic Fruit Physics, Exact-Angle Slicing, Combos & Catalog Wiring
- [x] Smooth velocity-gated **Katana Blade Trail** with real-time line-segment-to-circle intersection (desktop mouse drag + mobile finger swipe)
- [x] 60Hz fixed-timestep parabolic fruit toss physics for 6 distinct fruits (**Watermelon, Orange, Apple, Kiwi, Pineapple, Strawberry**) splitting cleanly into **2 rotating halves** along the exact slash angle
- [x] Persistent fading **juice splatter decals** on the warm wooden dojo wall + directional juice droplets & floating score callouts
- [x] **One-Swipe Combo System** (`3+` fruits within `220ms` awards bonus combo points), **Critical +10** lucky strikes, **3 Missed-Fruit Strikes** (`✕ ✕ ✕`), and **Sizzling Bombs** (white-out blast game over)
- [x] Procedural Web Audio SFX (velocity-scaled sword whoosh, wet slice, combo arpeggio, bomb boom), `visibilitychange` auto-pause, `localStorage` persistence (`dgames_fruit_ninja_v1`), 640×420 SVG cover, and catalog wiring in `public/assets/dgames-home.js`

## Day 2 — Arcade Mode (60s + 3 Special Bananas), Zen Mode & Unlockable Blades / Dojos
- [x] **Arcade Mode (60s)** with **Freeze Banana ❄️** (slow-mo + paused clock), **Frenzy Banana 🌈** (rapid side-cannon fruit storm), **Double Points Banana 2×**, and `-10` point penalty bombs
- [x] **Zen Mode (90s)**: Zero bombs, pure combo-chasing flow with high-density fruit waves
- [x] **Dojo Armory Drawer**: **5 Unlockable Blades** (Classic Steel, Flame Blade, Frost Katana, Plasma Neon, Rainbow Trail) and **3 Dojos** (Bamboo Dojo, Cherry Blossom Night, Golden Temple) unlocked by score & total sliced milestones
- [x] Expanded headless Node smoke test covering Arcade/Zen modes, blade/dojo equipping, slicing, and auto-pause

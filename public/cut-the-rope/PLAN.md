# Cut the Rope — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of **Cut the Rope** for D'Games (`public/cut-the-rope/`).

## Day 1 — Core Verlet Rope Physics, Om Nom, Cardboard Box (Levels 1–6) & Catalog Wiring
- [x] 60Hz fixed-timestep Verlet rope-chain physics engine with slack/tension constraints, multi-rope suspension, and candy pendulum momentum
- [x] Exact 2D segment-intersection swipe-to-cut blade (mouse drag + mobile touch) with glowing slash trail and severed rope tail physics
- [x] Auto-attach dotted rope hook rings with snap-on catch physics
- [x] Expressive animated Om Nom (idle breathing, eye-tracking toward candy, wide-mouth anticipation, happy chew victory, sad miss reaction)
- [x] **Cardboard Box — 6 Handcrafted Levels** (1-1 First Snip through 1-6 Chain Relay) with 3 collectible stars per level and `localStorage` star persistence
- [x] Procedural Web Audio synth (rope snip, ascending star chimes, hook snap, chomp fanfare) + `visibilitychange` auto-pause + keyboard shortcuts (`1`–`4` cut, `R` restart, `P`/`Esc` pause, `M` mute)
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/cut-the-rope.svg`) and catalog registration in `public/assets/dgames-home.js`

## Day 2 — Fabric Box (Levels 7–12), Bubbles, Air Cushions, Spikes & Polish
- [x] **Floating Bubbles**: Candy enters a translucent soap bubble and floats upward with gentle wobble until clicked/tapped (or `Space`) to pop
- [x] **Air Cushions (Bellows)**: Directional squeeze-pumps that fire visible wind streams and apply velocity impulse to the candy on tap/click (or `A`/`D`/`W`)
- [x] **Spikes & Hazards**: Metallic spike bars that shatter the candy into peppermint crumbs on contact
- [x] **Elastic Bungee Ropes**: Stretchy high-recoil spring ropes for trampoline-style launches
- [x] **Fabric Box — 6 New Levels (Stages 2-1 through 2-6)** combining bubbles, air cushions, auto-hooks, bungee ropes, and spikes (36 total stars across 12 levels)
- [x] Box switcher UI (Cardboard Box vs. Fabric Box) in Level Select with per-box star progress and 180-frame headless Node smoke test

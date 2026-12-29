# Subway Surfers — 2-Day Build Plan

High-fidelity HTML5 Canvas 3D-perspective recreation of **Subway Surfers** for D'Games (`public/subway-surfers/`).

## Day 1 — 3-Lane 3D Perspective Engine, Trains, Train-Roof Surfing, Hoverboard & Catalog Wiring
- [x] Real-time 3D-to-2D perspective projection (`project(x, y, z)`) with vanishing point, receding 3-lane railway tracks, catenary gantries, colorful city skyline buildings, and far-to-near painter's sorting
- [x] Authentic 60Hz fixed-timestep 3-lane runner physics: snappy lane-switch interpolation with body lean, parabolic jump (`ArrowUp`/`W`), fast-drop & roll (`ArrowDown`/`S`), train-roof riding via ramps, and lateral graze stumble vs. frontal crash
- [x] Procedural chunk spawner: stationary & oncoming **Subway Trains** (with climbable ramps), **Low Jump Barriers**, **High Roll Barriers**, **Full Barriers**, and sweeping **3D Gold Coin Arcs**
- [x] **Hoverboard Shield** (`Space` or Double-Tap): 20s glowing board under the runner that absorbs a crash with an explosive shockwave clearing nearby obstacles
- [x] Inspector chase pressure, procedural Web Audio SFX, keyboard + mobile swipe controls, `visibilitychange` auto-pause, `localStorage` persistence (`dgames_subway_surfers_v1`), 640×420 SVG cover, and catalog wiring in `public/assets/dgames-home.js`

## Day 2 — Power-Ups (Jetpack, Coin Magnet, Super Sneakers, 2× Multiplier), Missions & Shop
- [x] **4 Classic Track Power-Ups**: **Jetpack** (sky-high flight + rainbow coin lanes), **Coin Magnet** (3-lane auto-vacuum with spark trails), **Super Sneakers** (jump directly onto train roofs), and **2× Score Multiplier**
- [x] **Active Missions & Permanent Multiplier**: Complete mission sets (collect coins, jump, grab power-ups) to permanently level up your score multiplier (`×1 → ×2 → ×3 ...`) and earn +100 bonus coins
- [x] **Character & Hoverboard Shop Drawer**: 4 unlockable runners + 4 hoverboard styles (with unique perks like Super Jump & Instant Snap) + 50-coin board refill
- [x] Expanded headless Node smoke test covering power-ups, mission progression, and shop unlocks

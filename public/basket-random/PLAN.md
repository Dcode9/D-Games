# Basket Random — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of the Poki hit **Basket Random** for D'Games.

## Day 1 — Core 2v2 Ragdoll Physics, Hoop & Net Simulation, 1P/2P Modes & First 4 Random Modifiers (Complete)
- [x] 60Hz fixed-timestep physics engine (`FIXED_DT = 1/60`) in a responsive `960×540` logical court.
- [x] Authentic 1-button 2v2 ragdoll mechanics: spring-loaded floor lean/sway, directional jump impulse along lean angle, airborne spin, articulated shooting arms raised on hold, and release-to-shoot arc + automatic **Slam Dunk** near the rim.
- [x] Accurate rim-peg & backboard collision physics, animated spring-mesh nets that ripple on swish, and downward rim-plane scoring sensor (first to 5 points wins).
- [x] **1P vs CPU** (reactive jump/shoot/block AI) and **2P Local** (`W` vs `ArrowUp`) + responsive mobile touch controls.
- [x] 4 distinct arenas (**Hardwood Gym**, **Beach Court**, **Backyard Sunset**, **Rooftop Night**) and 4 Day-1 random round modifiers (**Classic**, **Giant Ball**, **Long Arms**, **Bouncy Floor**).
- [x] Synthesized Web Audio SFX (court bounce, rim clank, net swish, whistle, buzzer, crowd cheer), mute/pause toggles, `visibilitychange` auto-pause, and `localStorage` win counter.
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/basket-random.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Full Chaos Modifiers, 3-Point Arcs, Dunk Slow-Mo, AI Difficulty & Smoke Testing (Planned)
- [ ] Add 6 more iconic Basket Random modifiers: **Heavy Metal Ball**, **Mini Ball**, **Ice Slippery Court**, **Giant Hoops**, **Moon Low-Gravity**, and **Big Heads**.
- [ ] Add 3-point long-range shot bonus (`+2` / `3-POINTER!` callout when scored from behind half-court) and dramatic brief slow-mo impact on **Slam Dunks**.
- [ ] Add AI difficulty selector (**Rookie** / **Pro** / **Boss**) and round-modifier banner reveal animation between points.
- [ ] Add randomized jersey/hat cosmetics per round (headbands, beach hats, winter beanies, sunglasses) for authentic Basket Random charm.
- [ ] Run automated headless Node 180-frame physics & scoring smoke test + `node --check` verification.

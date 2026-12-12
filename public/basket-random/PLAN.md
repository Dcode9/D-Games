# Basket Random — 2-Day Build Plan (Complete)

High-fidelity HTML5 Canvas recreation of the Poki hit **Basket Random** for D'Games.

## Day 1 — Core 2v2 Ragdoll Physics, Hoop & Net Simulation, 1P/2P Modes & First 4 Random Modifiers (Complete)
- [x] 60Hz fixed-timestep physics engine (`FIXED_DT = 1/60`) in a responsive `960×540` logical court.
- [x] Authentic 1-button 2v2 ragdoll mechanics: spring-loaded floor lean/sway, directional jump impulse along lean angle, airborne spin, articulated shooting arms raised on hold, and release-to-shoot arc + automatic **Slam Dunk** near the rim.
- [x] Accurate rim-peg & backboard collision physics, animated spring-mesh nets that ripple on swish, and downward rim-plane scoring sensor (first to 5 points wins).
- [x] **1P vs CPU** (reactive jump/shoot/block AI) and **2P Local** (`W` vs `ArrowUp`) + responsive mobile touch controls.
- [x] 4 initial arenas (**Hardwood Gym**, **Beach Court**, **Backyard Sunset**, **Rooftop Night**) and 4 initial modifiers (**Classic**, **Giant Ball**, **Long Arms**, **Bouncy Court**).
- [x] Synthesized Web Audio SFX (court bounce, rim clank, net swish, jump/shoot, dunk thud), mute/pause toggles, `visibilitychange` auto-pause, and `localStorage` persistence.
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/basket-random.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Full 10 Chaos Modifiers, 3-Point Arcs, Dunk Slow-Mo, AI Difficulty & Smoke Testing (Complete)
- [x] Added 6 more iconic chaos modifiers (10 total): **Heavy Metal Ball** (`g=1760`, `bounce=0.45`, steel ball & heavy thud), **Mini Ball** (`r=12`), **Ice Slippery Court** (`friction=0.975`, frosted floor), **Giant Hoops** (`rimR=50`), **Moon Low-Gravity** (`g=710`, Lunar Court with twinkling stars), and **Big Heads** (`1.65×` bobblehead hitbox).
- [x] Added half-court **3-Pointer (`+2`)** long-range shot bonus with celebratory callout & arpeggio fanfare, plus dramatic `0.28×` **Slam Dunk slow-mo impact** with rim sparks.
- [x] Added persisted **CPU Difficulty Selector** (**Rookie** / **Pro** / **Boss**) + 1P win streak tracking.
- [x] Added randomized per-round player cosmetics (**Headband**, **Winter Beanie**, **Straw Hat**, **Shades**) and round-modifier banner reveals.
- [x] Verified with `node --check` on catalog & inline script + 180-frame headless Node simulation smoke test.

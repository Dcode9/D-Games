# Hill Climb Racing — 2-Day Build Plan

High-fidelity HTML5 Canvas 2D spring-damper physics recreation of **Hill Climb Racing** for D'Games (`public/hill-climb-racing/`).

## Day 1 — 2D Suspension Physics, Rolling Hills, Fuel, Coins, Flips & Catalog Wiring
- [x] 60Hz fixed-timestep (4× substepped) 2D rigid-body chassis + dual-wheel spring-damper suspension physics with slope-normal traction, rolling resistance, and angular pitch torque
- [x] Classic **Hill Climber Jeep** with animated driver head, wheel rim rotation, exhaust smoke, dirt kick-up particles, and driver-down rollover detection
- [x] Endless **Countryside** procedural multi-octave rolling hills with progressive steepness, tiered Gold Coins (`5`, `25`, `100`, `500`), Red Fuel Cans every ~150m, and **Backflip / Flip (+1000 🪙)** & **Air Time** stunt bonuses
- [x] Live Fuel gauge, RPM/Boost HUD, desktop keyboard (`→`/`D` Gas, `←`/`A` Brake) + tactile mobile **BRAKE / GAS** pedal buttons, procedural Web Audio engine & SFX, `visibilitychange` auto-pause, `localStorage` persistence (`dgames_hill_climb_v1`), 640×420 SVG cover, and catalog wiring in `public/assets/dgames-home.js`

## Day 2 — Garage Upgrades (Engine, Suspension, Tires, 4WD), 3 Vehicles & 4 Stages (Incl. Moon!)
- [x] **Garage Upgrade Shop**: Upgrade Engine, Suspension, Tires, and 4WD (Levels 1–5) using collected coins with real physics impact
- [x] **3 Unlockable Vehicles**: Classic Jeep, Motocross Bike (agile & flip-friendly), and Monster Truck (giant tires & high torque)
- [x] **4 Unlockable Stages**: Countryside, Sunset Desert (rolling dunes), Arctic Ice (low-friction grip + snow), and **Moon** (low gravity `0.24g` giant airtime & multi-flips!)
- [x] Expanded headless Node smoke test covering garage upgrades, vehicle/stage switching, and Moon gravity physics

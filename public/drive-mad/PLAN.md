# Drive Mad — Multi-Day Build Plan (Completed)

High-fidelity HTML5 2D rigid-body monster-truck stunt & bridge physics game for D'Games (inspired by Poki's *Drive Mad* by Martin Magni / Fancade), engineered with exact spring-damper wheel suspension, pitch-torque air control, breakable plank bridges, seesaw ramps, and roof-crush rollover detection.

## Day 1 (Completed — 2026-12-01)
- [x] Fixed-timestep 60Hz 2D vehicle & suspension physics engine:
  - Chassis rigid body (`x, y, vx, vy, angle, angVel`) coupled to oversized wheels via spring-damper struts
  - Grounded wheel raycast / segment contact solver with tire traction, motor torque, and suspension compression feedback
  - Authentic Drive Mad pitch torque: accelerating pitches the nose up (wheelie) and rotates the chassis counter-clockwise in mid-air; braking/reversing pitches the nose down so landing flat off steep jumps requires active throttle feathering
  - Roof-crush / cab rollover sensor: landing upside-down crushes the cab struts, triggers debris particles + screen shake, and auto-resets the stage
- [x] 5 hand-crafted progressive stunt tracks (Stages 1–5):
  - **Stage 1 (Ripple Bridges)**, **Stage 2 (Fragile Planks)**, **Stage 3 (Seesaw Balance)**, **Stage 4 (Big Air Kickers)**, and **Stage 5 (Mad Gauntlet)**
- [x] Controls, audio & D'Games integration:
  - Desktop (`W` / `Up` / `D` / `Right` to drive forward + pitch up; `S` / `Down` / `A` / `Left` to reverse/brake + pitch down; `R` to retry) + large left/right mobile touch pedals
  - Stage selector, best-time persistence (`localStorage`), procedural Web Audio SFX, and automatic pause when tab/document is hidden
  - Original illustrated SVG cover (`/assets/covers/drive-mad.svg`) and catalog entry in `public/assets/dgames-home.js`

## Day 2 (Completed — 2026-12-02)
- [x] Added **Stages 6–10** with 4 distinct multi-axle vehicle variants & dynamic obstacles:
  - **4x4 Monster** (balanced 2-axle stunt truck), **6x6 Hauler** (long-wheelbase 3-axle rig that spans step trenches), **Bouncy Buggy** (high-travel soft springs & responsive air pitch), and **Heavy Crawler** (low-center-of-gravity 4-axle 8x8 rig)
  - **Stage 6 (6x6 Hauler Convoy)**, **Stage 7 (Elevator Shafts)** with vertical moving lift platforms, **Stage 8 (Wrecking Alley)** with swinging overhead wrecking-ball pendulums, **Stage 9 (Nitro Sky Arch)** with high-speed nitro boost pads, and **Stage 10 (Drive Mad Finale)**
- [x] Added **Time Trial Medal System** (Gold `🥇`, Silver `🥈`, and Bronze `🥉` target times per stage saved in `localStorage`)
- [x] Verified syntax and pushed complete build to `daily-game/drive-mad`

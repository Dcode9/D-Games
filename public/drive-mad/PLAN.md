# Drive Mad — Multi-Day Build Plan

High-fidelity HTML5 2D rigid-body monster-truck stunt & bridge physics game for D'Games (inspired by Poki's *Drive Mad* by Martin Magni / Fancade), engineered with exact spring-damper wheel suspension, pitch-torque air control, breakable plank bridges, seesaw ramps, and roof-crush rollover detection.

## Day 1 (Completed — 2026-12-01)
- [x] Fixed-timestep 60Hz 2D vehicle & suspension physics engine:
  - Chassis rigid body (`x, y, vx, vy, angle, angVel`) coupled to oversized Front & Rear wheels via spring-damper struts (`springK: 4200`, `damping: 260`, `restLength: 42`, `maxTravel: 26`)
  - Grounded wheel raycast / segment contact solver with tire traction, motor torque, and suspension compression feedback
  - Authentic Drive Mad pitch torque: accelerating pitches the nose up (wheelie) and rotates the chassis counter-clockwise in mid-air; braking/reversing pitches the nose down so landing flat off steep jumps requires active throttle feathering
  - Roof-crush / cab rollover sensor: landing upside-down crushes the cab struts, triggers debris particles + screen shake, and auto-resets the stage
- [x] 5 hand-crafted progressive stunt tracks (Stages 1–5):
  - **Stage 1 (Ripple Bridges)**: Step ramps and gentle suspension rhythm bridges
  - **Stage 2 (Fragile Planks)**: Collapse-on-delay bridge planks that fall away 0.25s after wheel contact
  - **Stage 3 (Seesaw Balance)**: Pivoting balance beams that tilt under truck weight
  - **Stage 4 (Big Air Gaps)**: High-angle stunt kickers requiring mid-air pitch control
  - **Stage 5 (Pendulum & Planks)**: Combined fragile planks, steep steps, and precision landing pads
- [x] Controls, audio & D'Games integration:
  - Desktop (`W` / `Up` / `D` / `Right` to drive forward + pitch up; `S` / `Down` / `A` / `Left` to reverse/brake + pitch down; `R` to retry) + large left/right mobile touch pedals
  - Stage selector, best-time persistence (`localStorage`), procedural Web Audio engine rumble + suspension thud + crash SFX, and automatic pause when tab/document is hidden
  - Original illustrated SVG cover (`/assets/covers/drive-mad.svg`) and catalog entry in `public/assets/dgames-home.js`

## Day 2 (Planned — 2026-12-02)
- [ ] Add **Stages 6–10** with advanced vehicle variants & dynamic obstacles:
  - Different stage vehicles (Long-Wheelbase 6x6 Hauler, Bouncy Buggy, Low-Rider Tank)
  - Moving elevator platforms, crushing pendulums, and loop-the-loop ramps
- [ ] Add **Time Trial Medal System** (Gold / Silver / Bronze target times per stage)
- [ ] Run full verification checks across desktop and mobile viewports and mark PR ready to merge

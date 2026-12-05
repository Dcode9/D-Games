# Rooftop Snipers — Multi-Day Build Plan (Completed)

High-fidelity HTML5 2-button physics ragdoll rooftop duel game for D'Games (inspired by Poki's *Rooftop Snipers* by New Eich Games), engineered with exact inverted-pendulum torso wobble, hold-to-raise arm aiming with dotted laser sight, jump-lean propulsion, heavy bullet knockback + gun recoil impulses, and first-to-5 match scoring.

## Day 1 (Completed — 2026-12-04)
- [x] Fixed-timestep 60Hz ragdoll & ballistic knockback physics engine:
  - Inverted-pendulum torso tilt dynamics (`tiltAngle`, `tiltVel`) with spring restoring torque when grounded and full rotational inertia when airborne
  - Authentic 2-button movement (`W` + `E` for Player 1, `I` + `O` or `Up` + `Left` for Player 2)
  - Heavy bullet impact physics: Headshots (`1.52x` impulse + helmet pop) and body shots with hit-stop freeze frames, screen shake, shell casings, and particles
- [x] 3 Rooftop Arenas (**Downtown Roof**, **Slanted Gables**, **Narrow Spire**)
- [x] **1P vs AI Sniper** + **2P Local PvP**, mobile touch controls, Web Audio SFX, original SVG cover (`/assets/covers/rooftop-snipers.svg`), and catalog integration

## Day 2 (Completed — 2026-12-05)
- [x] Added **5 Weapons** in Chaos Mix mode:
  - **Revolver**, **Heavy Sniper** (`2250 px/s`, `1.48x` knockback), **Tommy Gun** (3-round burst recoil), **Grenade Launcher** (arcing physics grenade with blast-wave shockwave), and **Tomahawk** (spinning arcing melee throw)
- [x] Added **5 Environmental Round Modifiers**:
  - **Standard**, **Gusty Wind** (animated wind gusts), **Moon Gravity** (`0.54x` gravity), **Bouncy Edges** (trampoline outer ledges), and **Falling Crates** (physics beach balls & crates dropping from the sky)
- [x] Added **2 More Arenas**: **Cargo Crane** (oscillating suspended steel girder transferring velocity to grounded snipers) and **Subway Overpass** (wide overpass with central cover shelter)
- [x] Added **4 Character Outfits**: **Classic Suit**, **Action Hero**, **Bandit** (sombrero), and **Cyber Agent** (neon visor)
- [x] Verified syntax and pushed complete build to `daily-game/rooftop-snipers`

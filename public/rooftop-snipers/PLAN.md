# Rooftop Snipers — Multi-Day Build Plan

High-fidelity HTML5 2-button physics ragdoll rooftop duel game for D'Games (inspired by Poki's *Rooftop Snipers* by New Eich Games), engineered with exact inverted-pendulum torso wobble, hold-to-raise arm aiming with dotted laser sight, jump-lean propulsion, heavy bullet knockback + gun recoil impulses, and first-to-5 match scoring.

## Day 1 (Completed — 2026-12-04)
- [x] Fixed-timestep 60Hz ragdoll & ballistic knockback physics engine:
  - Inverted-pendulum torso tilt dynamics (`tiltAngle`, `tiltVel`) with spring restoring torque when grounded and full rotational inertia when airborne
  - Authentic 2-button movement (`W` + `E` for Player 1, `I` + `O` or `Up` + `Left` for Player 2):
    - **Jump**: Launches upward while applying horizontal velocity proportional to the current torso lean (`sin(tiltAngle)`), plus a backflip/frontflip angular impulse when holding a deep lean
    - **Shoot (Hold to Aim, Release to Fire)**: Holding raises the weapon arm from hip (`+55°`) up through horizontal (`0°`) to high angle (`-62°`) while projecting a dotted laser sight; releasing fires a high-velocity projectile and applies authentic gun recoil impulse (`recoilVx`, `recoilTorque`)
  - Heavy bullet impact physics: Headshots (`1.55x` impulse + helmet pop) and body shots (`1.0x` impulse) blast the opponent backward toward the rooftop drop-off with hit-stop freeze frames (`45ms`), screen shake, shell casings, and blood/spark particles
- [x] 3 Rooftop Arenas (Day 1 Pack):
  - **Downtown Roof**: Classic flat skyscraper ledge duel
  - **Slanted Gables**: Peaked roof slope pulling players toward the outer gutters
  - **Narrow Spire**: Compact high-altitude tower with short knockback margins
- [x] Modes, AI & D'Games integration:
  - **1P vs AI Sniper** (reactive lead-aiming and edge-recovery jumps) + **2P Local PvP**
  - Responsive mobile touch buttons for 1P and 2P split controls
  - Procedural Web Audio gunshot, ricochet, jump, and ring-out cheer SFX + automatic pause when tab/document is hidden
  - Original illustrated SVG cover (`/assets/covers/rooftop-snipers.svg`) and catalog entry in `public/assets/dgames-home.js`

## Day 2 (Planned — 2026-12-05)
- [ ] Add **Chaotic Round Modifiers & Weapon Variations**:
  - **Revolver** (balanced classic), **Heavy Sniper** (high knockback + long laser), **Tommy Gun** (3-round burst recoil), **Grenade Launcher** (arcing blast wave), and **Tomahawk Throw**
  - Environmental round hazards: **Gusty Rooftop Wind**, **Low Gravity Moon Roof**, **Bouncy Trampoline Ledges**, and **Crates / Beach Balls** dropping from the sky
- [ ] Add **2 More Arenas**: **Cargo Crane** (oscillating suspended platform) and **Subway Overpass**
- [ ] Add **Character Outfits** (Classic Suit, Action Hero, sombrero Bandit, Cyber Agent)
- [ ] Run full verification checks across desktop and mobile viewports and mark PR ready to merge

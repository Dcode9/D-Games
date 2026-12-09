# Drift Boss — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of the Poki hit **Drift Boss** for D'Games.

## Day 1 — Core Isometric Engine, Drift Physics & Endless Skyway (Complete)
- [x] True 60Hz fixed-timestep simulation (`FIXED_DT = 1/60`) with isometric projection (`+U` up-left when released, `+V` up-right when held).
- [x] Authentic two-angle drift physics: brisk steering `heading` (`10.5 rad/s`) + trailing tire-grip `velAngle` (`5.4 rad/s`) creating real slip-angle slides, chassis roll, dual asphalt skidmarks, and tire smoke particles.
- [x] Procedural zig-zag elevated 3D track generator with painter's-order depth sorting, corner chevron curbs, narrow high-score sections, and progressive speed scaling (`4.4` → `7.2` tiles/sec).
- [x] Accurate track-bounds detection with outer-edge tire-tipping physics and 3D gravity fall-off animation.
- [x] Spinning gold coin pickups on apex & risk lines with `localStorage` persistence for Best Score, Coins, and Car selection.
- [x] 3 Day-1 playable isometric 3D vehicles (Classic Red, Street Taxi, Cyber GT) with distinct silhouettes and garage switcher.
- [x] Synthesized Web Audio SFX (engine purr, slip-scaled tire screech, coin chimes, milestone fanfare, fall swoosh) + mute toggle.
- [x] Desktop (`Space` / `Mouse` / `Up` / `Right`) + full-screen mobile touch controls + automatic `visibilitychange` pause.
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/drift-boss.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Ramps, Boosters, Full 8-Car Garage & Polish (Planned)
- [ ] Elevation & ramp physics: inclined launch ramps, airborne jump arcs with shadow separation, landing suspension bounce, and bumpy/wavy road segments.
- [ ] Authentic Drift Boss pre-run boosters purchasable with coins: **Double Score** (2× points), **Car Insurance** (1 automatic fall-recovery respawn per run), and **Coin Magnet** (pulls nearby coins onto your line).
- [ ] Expand garage to 8 unlockable vehicles (Ambulance, Police Cruiser with lightbar, Ice Cream Van, Rally Hatch, Muscle Coupe, Monster Truck) with subtle handling stats.
- [ ] Perfect-corner drift combo multipliers, dynamic sky-palette transitions by distance (Sunset → Twilight → Neon Night → Dawn), and floating callouts.
- [ ] Headless physics & smoke test verification across narrow ledges, ramps, and booster edge cases.

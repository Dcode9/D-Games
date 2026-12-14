# Moto X3M — 2-Day Build Plan (Complete)

High-fidelity HTML5 Canvas recreation of the Poki hit **Moto X3M** for D'Games.

## Day 1 — 2-Wheel Suspension Engine, Flip Time Bonuses, 5 Stunt Levels & Audio (Complete)
- [x] 60Hz fixed-timestep rigid-body dirt-bike physics (`FIXED_DT = 1/60`) with independent front & rear spring-damper wheel suspension against smooth terrain polylines.
- [x] Authentic Moto X3M controls & stunt loop: rear-wheel drive (`Up`/`W`), brake/reverse (`Down`/`S`), ground wheelies & mid-air spin (`Left`/`A` backflip, `Right`/`D` frontflip), and **`-0.5s` Flip Time Bonus** for every clean 360° flip.
- [x] Rider helmet crash detection, explosive TNT crates, checkpoint flag respawns (keeping run clock active), and checkered finish gate.
- [x] 5 handcrafted Day-1 beach/sunset stunt levels with 3-star par times, level select grid, and `localStorage` star/best-time persistence.
- [x] Synthesized Web Audio 2-stroke dirt-bike engine rev, flip chime, TNT boom, checkpoint ding, and victory fanfare + mute/pause & `visibilitychange` auto-pause.
- [x] Responsive desktop keyboard + mobile corner touch pedals (`↺` `↻` / `BRAKE` `GAS`).
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/moto-x3m.svg`) and catalog entry in `public/assets/dgames-home.js`.

## Day 2 — Levels 6–10, Sawblades, Boost Pads, 3 Unlockable Bikes & Smoke Testing (Complete)
- [x] Added 5 advanced stunt levels (Levels 6–10: *Sawblade Canyon*, *Rickety Bridges*, *Turbo Launchpad*, *Double Flip Factory*, *X3M Finale*) with spinning circular sawblades, collapsing wooden plank bridges (`0.28s` collapse delay after wheel contact), and turbo boost pads (`+310 vx` burst + flame trail & swoosh SFX).
- [x] Added 3 unlockable bikes/riders unlocked via total Stars earned (`★ / 30`): **Motocross** (`0★`), **Ninja Sport** (`6★`, higher torque & snappier flip), and **Skeleton Ghost** (`14★`, skull rider + flame exhaust + peak torque/flip).
- [x] Added Best-Time delta badge (`-0.42s NEW BEST!` / `+0.31s vs Best`) on stage clear.
- [x] Verified with `node --check` on catalog & inline script + 180-frame headless Node physics/render smoke test.

# OvO — Multi-Day Build Plan (Completed)

High-fidelity HTML5 precision parkour & speedrun platformer for D'Games (inspired by Poki's *OvO* by Dedra Games), engineered with exact OvO movement physics: momentum slides, slide-jumps, mid-air dives, smash-jump super bounces, wall-slides, wall-kicks, instant zero-latency respawns, Personal-Best Ghost Replay, and millisecond speedrun timing.

## Day 1 (Completed — 2026-12-06)
- [x] Fixed-timestep 60Hz OvO parkour physics engine:
  - Crisp horizontal acceleration & momentum preservation
  - **Slide** (`Down` / `S` while grounded): shrinks hitbox height (`50 -> 24px`) to clear low tunnels and triggers a forward burst impulse (`slideSpeed: 560`)
  - **Slide Jump**: jumping during a slide preserves boosted horizontal momentum (`535 px/s`)
  - **Dive / Ground Pound** (`Down` / `S` in mid-air): fast-fall downward plunge (`diveVy: 940`)
  - **Smash Jump**: pressing `Jump` within `175ms` of landing from a Dive triggers an authentic super-high bounce (`smashJumpVel: -840` vs normal `-605`) with shockwave ring & dust burst
  - **Wall Slide & Wall Jump**, **Spring Jump Pads**, **Spikes**, **Coins**, and **Checkered Finish Flag**
- [x] **Levels 1–6** (Warmup, Wall Climb, Low Clearance, Smash Bounce, Spring Vault, Parkour Gauntlet)
- [x] Speedrun HUD, Web Audio SFX, mobile touch controls, original SVG cover (`/assets/covers/ovo.svg`), and catalog integration

## Day 2 (Completed — 2026-12-07)
- [x] Added **Levels 7–12** featuring advanced speedrun obstacles:
  - **Level 7 (Sawblade Sprint)**: Rotating oscillating sawblades across tunnels and ledges
  - **Level 8 (Crumble Bridge)**: Timed orange crumble blocks that shake and break after `0.34–0.38s`
  - **Level 9 (One-Way Ascent)**: Dashed jump-through one-way ledges + wall-kicks
  - **Level 10 (Dive Shaft)**: Vertical chimney dive + smash-jump rebound
  - **Level 11 (Razor Alley)** & **Level 12 (OvO Grandmaster)**: Full parkour combo gauntlets
- [x] Added **Best-Run Ghost Replay System**: records your personal-best run at 30Hz in `localStorage` and races a translucent cyan speedrun ghost alongside you on subsequent attempts
- [x] Added **4 Runner Skins**: **Classic Ink**, **Cyber Cyan**, **Crimson Ninja**, and **Golden Runner**
- [x] Verified syntax and pushed complete build to `daily-game/ovo`

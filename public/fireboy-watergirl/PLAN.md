# Fireboy & Watergirl: Forest Temple — 2-Day Build Plan

High-fidelity HTML5 Canvas recreation of **Fireboy and Watergirl (The Forest Temple)** for D'Games (`public/fireboy-watergirl/`).

## Day 1 — Dual-Character Elemental Engine, Temple Puzzles (Stages 1–4) & Catalog Wiring
- [x] 60Hz fixed-timestep dual-character platformer physics with tight AABB collision, coyote time, moving elevator carry, and pushable stone crates
- [x] Authentic elemental rules: Lava (Fireboy safe / Watergirl steams), Water (Watergirl safe / Fireboy sizzles), Green Acid Goo (deadly to both), Red & Blue elemental gems
- [x] Interactive temple mechanisms: linked Floor Pressure Plates (buttons holdable by players or crates), toggleable Levers, sliding Stone Gates & Elevators, and Twin Exit Doors
- [x] **4 Handcrafted Forest Temples** (*1: First Steps*, *2: Twin Levers*, *3: Crate Bridge*, *4: Acid Crossing*) with timer, gem counters, and `localStorage` best-time/gem persistence
- [x] Desktop dual-hand / 2P local controls (Watergirl `WASD` + Fireboy `Arrow Keys`) + full mobile touch controls with 1-tap character switcher, Web Audio SFX, and `visibilitychange` auto-pause
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/fireboy-watergirl.svg`) and catalog registration in `public/assets/dgames-home.js`

## Day 2 — Temples 5–8, Updraft Wind Fans, Crumbling Bridges, A/B/C Rank Grading & Polish
- [x] **Updraft Wind Fans**: Vertical air vents (permanent or lever/button-toggled) that lift Fireboy & Watergirl smoothly up tall temple shafts with animated wind-streak particles
- [x] **Crumbling Temple Bridges**: Cracked mossy stone slabs that shake and collapse briefly after being stepped on, then reform
- [x] **4 New Temples (Stages 5–8)**: *5: Wind Shafts*, *6: Crumbling Steps*, *7: Twin Elevators*, *8: Grand Forest Sanctum* (8 total stages)
- [x] **Rank Grading System (`A` / `B` / `C`)** based on par speed + collecting all elemental gems, persisted in `localStorage` and shown in Temple Select & Victory card
- [x] **Solo Assist Toggle** (`Tab` or HUD button) for effortless 1-hand play + headless Node smoke test across Day 2 temples

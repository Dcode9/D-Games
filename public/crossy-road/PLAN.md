# Crossy Road — 2-Day Build Plan

High-fidelity HTML5 Canvas 2.5D voxel recreation of **Crossy Road** for D'Games (`public/crossy-road/`).

## Day 1 — 2.5D Isometric Voxel Engine, Infinite Lanes, Log Riding, Trains & Catalog Wiring
- [x] Crisp 2.5D isometric voxel projection (`drawVoxelBox` with top/left/right lit faces and painter's depth sorting)
- [x] 60Hz fixed-timestep grid-hop physics with parabolic squash-and-stretch arc, input buffering, keyboard (`WASD`/Arrows/`Space`), and mobile tap/swipe controls
- [x] Procedural infinite lane generator: Grass (trees/boulders with guaranteed passable corridors), Roads (multi-speed Cars, Taxis, Semi-Trucks), Rivers (drifting Wooden Logs with sub-tile riding + Lily Pads), and Train Tracks (flashing red warning signal + High-Speed Bullet Train)
- [x] Back-edge Eagle swoop catch, flat squash & water splash effects, collectible spinning Gold Coins, procedural Web Audio SFX, `visibilitychange` auto-pause, and `localStorage` High Score & Coin bank
- [x] Original 640×420 illustrated SVG cover (`public/assets/covers/crossy-road.svg`) and catalog registration in `public/assets/dgames-home.js`

## Day 2 — 8 Unlockable Voxel Characters, Prize Machine Gacha & Biome Shifts
- [x] **8 Unlockable Voxel Characters**: Classic Chicken, Mallard Duck, Shiba Dog, Frog, Penguin, Robot, Wizard, and Golden Dragon (distinct voxel silhouettes, colors & hop voices)
- [x] **Prize Machine (100-Coin Gacha Unlock)** + Score milestone unlocks persisted in `localStorage`
- [x] **Dynamic Biome Shifts** every 35 rows (Sunny Meadow → Sunset Desert → Winter Snow → Midnight Neon) with smooth palette transitions and ambient weather particles
- [x] Character Select drawer UI + headless Node smoke test covering character switching, biomes & coin gacha

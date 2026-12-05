# Design System: D’Games

**Repository:** `Dcode9/D-Games`
**Live URL:** https://games.d-verse.in
**Direction:** Warm Paper Arcade — a tactile, sunlit tabletop console for instant-play browser games.

## 1. Visual Theme & Atmosphere

D’Games is an instant-play browser arcade and daily games portal inside the D’Verse ecosystem. Rather than defaulting to dark-mode neon or generic purple-blue AI gradients, the portal and its shared game shells use a **Warm Paper Arcade** aesthetic: warm newsprint canvas surfaces, crisp cream cardstock cards, deep pine-charcoal ink, and a single vibrant chartreuse accent paired with restrained warm terracotta and ochre accents for game collections and telemetry.

- **Density:** Daily App Balanced (5/10) — generous breathing room on the home stage, compact scannable grids in the full library, and uncluttered HUD chrome inside playable games.
- **Variance:** Offset Asymmetric (6/10) — split editorial featured stage on the first screen, varied rhythm across solo mini-games, full arcade picks, mood collections, and upcoming prototypes.
- **Motion:** Tactile CSS Micro-Motion (5/10) — hardware-accelerated `transform` and `opacity` transitions only, press depth on tactile controls, and full `prefers-reduced-motion: reduce` support.

## 2. Color Palette & Roles

Every color is declared as a `:root` CSS custom property. No raw hex, `rgb()`, or `rgba()` literals appear in component rules past the token block. Pure black (`#000000`), pure white (`#FFFFFF`), and violet/purple hues are strictly excluded.

### Neutral Ramp (Warm Paper & Pine Ink)
- **Newsprint Canvas** (`#f4f0e6`) — `--bg`: Primary page background surface.
- **Pressed Pulp** (`#eae4d6`) — `--bg-subtle`: Navigation rail, recessed control wells, and secondary chips.
- **Cream Cardstock** (`#fcfaf4`) — `--surface`: Elevated cards, search input, modal player bar, and game HUD panels.
- **Warm Hover Wash** (`#e2dccb`) — `--surface-hover`: Hover fill for neutral navigation items and controls.
- **Deep Pine Ink** (`#1c221d`) — `--ink`: Primary text, headings, and solid primary button fills (never `#000000`).
- **Slate Moss** (`#434b44`) — `--ink-soft`: Secondary descriptive copy (exceeds 7:1 contrast on Newsprint Canvas).
- **Graphite Sage** (`#5a6258`) — `--muted`: Metadata, durations, counts, and supporting hints (exceeds 5:1 contrast on both `#f4f0e6` and `#fcfaf4`).
- **Hairline Rule** (`#d4cebe`) — `--line`: 1px structural borders and dividers.
- **Control Boundary** (`#9e9989`) — `--line-strong`: Interactive input and button borders (meets WCAG 1.4.11 3:1 non-text contrast).

### Primary Accent & Status Roles
- **Chartreuse Arcade** (`#b8e96b`) — `--accent`: Active navigation pill, saved-star active icon, level badges, and primary highlight.
- **Chartreuse Edge** (`#86b83e`) — `--accent-strong`: Tactile button bottom border and active bar indicator.
- **Deep Meadow** (`#2f5d1a`) — `--accent-deep`: Accessible focus rings (`:focus-visible`) and high-contrast accent ink on light surfaces (exceeds 6:1 contrast).
- **Soft Meadow Wash** (`#e5f0cf`) — `--accent-tint`: Featured game hero backdrop.
- **Meadow Border** (`#bfd39b`) — `--accent-border`: Featured hero structural frame.
- **Warm Vermilion** (`#b84b34`) — `--terracotta`: Combo highlights, warnings, and destructive/alert cues.

### Collection Tints & Player Stage
- **Sage Wash / Border** (`#e1ebdd` / `#c1d4ba`) — Arcade mood collection card.
- **Ochre Wash / Border** (`#f3ebd4` / `#dfd0a8`) — Puzzle mood collection card.
- **Terracotta Wash / Border** (`#f4e3dd` / `#e1c0b4`) — Action mood collection card.
- **Console Slate** (`#141a17`) — `--stage-dark`: Fullscreen game player backdrop and dark-surface game container.
- **Console Cream** (`#f4f0e6`) — `--stage-ink`: High-contrast ink on dark surfaces (never pure `#FFFFFF`).

## 3. Typography Rules

Distinctive, high-character type pairing loaded via Google Fonts (`display=swap`) with tuned fallbacks. `Inter`, `Roboto`, and generic system defaults are banned.

- **Display (`--font-display`):** `Bricolage Grotesque` (weights 700, 800) — used for brand wordmark, hero `<h1>`, page `<h1>`, section `<h2>`, and game overlay titles. Track-tight (`-0.03em`), line-height `1.05`–`1.2`, `text-wrap: balance`, `overflow-wrap: break-word; min-width: 0`.
- **Body & UI (`--font-sans`):** `Plus Jakarta Sans` (weights 400, 500, 600, 700) — used for descriptions, navigation, buttons, labels, and chips. Base size `1rem` (`16px`) on body and inputs (prevents iOS Safari zoom), `line-height: 1.5`, sentence case, untracked.
- **Telemetry & Counters (`--font-mono`):** `IBM Plex Mono` (weights 500, 600) — used strictly for scores, timers, keyboard shortcuts, and level numbers, always paired with `font-variant-numeric: tabular-nums` so live numbers never shift layout.
- **Label Discipline:** No eyebrows above `<h1>`, no micro-uppercase tracked labels, and no straight ASCII apostrophes or three-period ellipses in UI copy (use typographic `’` and `…`).

## 4. Component Stylings

- **Primary Buttons:** Solid Deep Pine Ink (`#1c221d`) fill with Console Cream (`#f4f0e6`) text, `12px` radius, `44px` minimum height, tactile `translateY(1px)` / `scale(0.96)` press feedback on `:not(:disabled):active`. One primary action per view.
- **Secondary & Utility Buttons:** Cream Cardstock (`#fcfaf4`) or Pressed Pulp (`#eae4d6`) fill with `1px` Control Boundary (`#9e9989`), `44px` minimum touch target, and instant `3px` Deep Meadow (`#2f5d1a`) `:focus-visible` ring.
- **Disabled State:** Always communicates via three channels — muted fill, muted ink, and `cursor: not-allowed` (never `opacity` alone).
- **Game Cards:** Clean unboxed artwork frame (`16px` radius, `16:10` aspect ratio) with a `1px` inset hairline border, `1P` / `Party` / `Lv` badge pills using solid cardstock fills (no glassmorphism blur), and a `44px × 44px` star save button. On hover-capable pointers (`@media (hover: hover)`), the card container lifts `-2px` while the artwork itself remains still (no zoom or tilt).
- **Mood Collection Cards:** Tactile tinted cardstock tiles (`16px` radius, `1px` matching border) with custom `currentColor` inline SVG glyphs (never emojis or dingbat characters).
- **Search Input:** Full `1rem` (`16px`) font size, `44px` minimum height, pill radius (`9999px`), `1px` Control Boundary border, keyboard shortcut `/` support, and a `44px` clear button.
- **Game Player Modal & Standalone HUD:** Crisp `64px` top bar with `44px` Back, Restart, and Fullscreen icon buttons (consistent `1.75px` stroke SVGs), accessible `inert` background locking, focus restoration, and clean `about:blank` iframe teardown on close.

## 5. Layout & Responsive Principles

- **Strict 4px Spacing Scale:** All padding, margins, and gaps sit on multiples of `4px` (`4, 8, 12, 16, 20, 24, 32, 40, 48px`).
- **Containment & Overflow:** `overflow-x: clip` on both `html` and `body` (never `overflow-x: hidden`, never `100vw`). Main content container capped at `1440px` and centered so wide viewports (1920px) expand outer gutters rather than stretching grids.
- **Grid Tracks:** All image-bearing grids use `minmax(0, 1fr)` so cards never blow out narrow tracks.
- **Responsive Breakpoints (320px–1920px):**
  - Desktop (`>= 1100px`): Sticky `224px` sidebar rail + fluid main stage (3–4 column game grid).
  - Tablet (`761px–1099px`): Compact `184px` sidebar rail + 2–3 column game grid.
  - Mobile (`<= 760px`): Single-column layout, fixed bottom tab bar with safe-area padding (`env(safe-area-inset-bottom)`), collapsible search, and 2-column (or 1-column at `<= 360px`) game grid with zero horizontal scroll.
- **Viewport Meta:** `width=device-width,initial-scale=1,viewport-fit=cover` across all pages — `user-scalable=no` and `maximum-scale=1` are banned so users can zoom freely (WCAG 1.4.4).

## 6. Motion & Interaction

- **Hardware-Accelerated Only:** Transitions animate exclusively `transform`, `opacity`, `background-color`, `border-color`, `color`, and `box-shadow`. Never `transition: all`, and never animate `width`, `height`, `top`, or `left` (progress/load bars use `transform: scaleX(...)` with `transform-origin: left`).
- **Timing & Easing:** Interactive controls use `150ms cubic-bezier(0.2, 0, 0, 1)`. Card entrances use a single subtle load reveal (`260ms`). Hover rules are gated inside `@media (hover: hover)` so touch screens never suffer sticky hover states.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables all transforms, transitions, animations, and auto-rotation while keeping every element visible.

## 7. Anti-Patterns (Banned)

- No emojis or dingbat characters as UI icons — use inline `currentColor` SVGs with `aria-hidden="true"`.
- No `Inter`, `Roboto`, or unstyled system fonts for display or primary UI.
- No pure black (`#000000`), pure white (`#FFFFFF`), purple/violet accents, or neon outer glows.
- No `backdrop-filter` glassmorphism panels over noisy backgrounds.
- No `transition: all` or layout-thrashing `width`/`height` animations.
- No eyebrows above `<h1>`, no tracked uppercase micro-labels, and no middle-dot-joined metadata strings.
- No invented player counts, fake ratings, or fabricated testimonials.
- No `100vw`, no `overflow-x: hidden`, and no `user-scalable=no`.

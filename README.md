# „გონების სავარჯიშო“ (Mind Gym)

A free, private, no-login brain-training Progressive Web App (PWA) built with pure vanilla HTML, CSS, and modern JavaScript (ES Modules).

## Overview
Mind Gym provides a 5-minute daily workout across **30 distinct cognitive games** spanning **6 cognitive domains**, with 15 progressive difficulty levels each:

### Cognitive Domains (6 Unified Categories)
1. **Memory (მეხსიერება — 6)**:
   - *Memory Grid* (`memory`) — Grid Recall & Sequence Memory
   - *Echo Stream* (`nback`) — Dual N-Back Working Memory
   - *Face & Name* (`memory_faces`) — Associative Facial Recognition
   - *Memory Juggler* (`ospan`) — Operation Span (Verification + Letter Recall)
   - *Chain Sum* (`pasat`) — Paced Serial Addition Test (PASAT)
   - *Melody Echo* (`simon`) — Audio-Visual Sequence Memory & Ear Training
2. **Attention (ყურადღება — 6)**:
   - *Stroop Focus* (`attention`) — Color-Word Interference Attention
   - *Quick Tap* (`speed`) — Choice & Moving-Target Reaction Time
   - *Eagle Eye* (`visual_search`) — Eriksen Flanker & Spotlight Visual Search
   - *Go / No-Go* (`inhibition`) — Motor & Stop-Signal Response Inhibition
   - *Object Tracker* (`mot`) — Multiple Object Tracking (Canvas2D)
   - *Triplet SET* (`set_game`) — Multi-Attribute Pattern Recognition
3. **Flexibility & Multitasking (მოქნილობა — 5)**:
   - *Mind Shift* (`flexibility`) — Rule-Switching & Uncued Set Shifting
   - *Rail Switcher* (`divided`) — Divided Attention & Dual-Track Dispatch
   - *Pipeline Sorter* (`color_flow`) — Dynamic Colored-Ball Routing
   - *Rhythm Pulse* (`rhythm_tempo`) — Sensorimotor Beat Synchronization
   - *Emergency Dispatch* (`prioritizer`) — Time-Critical Priority Triage
4. **Logic & Planning (ლოგიკა და დაგეგმვა — 6)**:
   - *Number Series* (`logic`) — Inductive Sequence Pattern Recognition
   - *Chalkboard Duel* (`math`) — Rapid Mental Arithmetic Comparison
   - *Number Sense* (`estimation`) — Non-Symbolic Quantity Estimation
   - *Tower Plan* (`tower`) — Tower of London Strategic Planning
   - *Matrix Mystery* (`raven`) — Raven Progressive Matrices (XOR & 3x3 Rules)
   - *Codebreaker* (`codebreaker`) — Deductive Elimination Puzzle
5. **Spatial Visualization (სივრცითი აღქმა — 4)**:
   - *Mind Rotation* (`spatial`) — 2D Polyomino & 3D Isometric Rotation
   - *Maze Route* (`spatial_path`) — Path Planning with Fog, Lasers & Chaser
   - *Paper Fold* (`spatial_folding`) — Mental Paper Folding & Hole Punching
   - *Cube Net* (`cube_net`) — 3D Die Net Folding & Face Projections
6. **Language & Reasoning (ენა და მსჯელობა — 3)**:
   - *Anagram Rush* (`language`) — Georgian & English Word Unscramble
   - *Semantic Rush* (`word_chains`) — Tiered Semantic Categorization
   - *Logic Chain* (`syllogism`) — Transitive, Categorical & Belief-Bias Syllogisms

## Interactive Tutorials & Bilingual Localization
- **Bilingual (`ka` + `en`)**: Full runtime switching between Georgian (default) and English across all UI views, games, tutorials, and lexical pools.
- **Interactive Guides**: Visual diagrams + hands-on practice trial before each game, re-openable via the `?` button in gameplay.

## Juicy Game Feel & Audio Design
- **Dual-layer Scoring**: Real-time arcade points, dynamic combo multipliers (`1x`–`4x`), speed bonuses, and adaptive Elo / Glicko-lite rating updates.
- **Procedural Pentatonic Chimes**: Melodic Web Audio feedback with zero audio file dependencies.
- **Mobile-Native Navigation**: Directional View Transitions, swipe-down bottom sheets, edge-swipe back, per-tab scroll memory, and safe-area layout.

## Privacy & Offline First
- **Zero tracking & zero external dependencies**: No CDNs, no remote tracking, no backend.
- **100% on-device storage**: Ratings, sessions, streaks, and settings live locally in IndexedDB (`gonis`).
- **Offline-capable**: Service Worker (`sw.js`, `gonis-v22`) precaches app shell icons, scripts, and all 30 games.
- **Data portability**: Validated atomic JSON export/import and double-confirmed reset.

## Scientific Honesty Disclaimer
> ეს არის ვარჯიშის პროგრესის მეტრიკა, არა კლინიკური შეფასება. რიცხვები ასახავს ნავარჯიშებ ამოცანებზე პროგრესს და არ ნიშნავს IQ-ს ან სამედიცინო შედეგს.
>
> *This is a practice-progress metric, not a clinical assessment. Scores reflect improvement on trained tasks and do not measure IQ or medical outcomes.*

## How to Run Locally
ES modules (`type="module"`) and Service Workers require a local HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Verification Scripts
```bash
node scripts/check-imports.mjs
node scripts/test-levels.mjs --levels=1,11,15
```

## File Structure
```
├── index.html             # Single-page application shell
├── style.css              # Design tokens, themes, View Transitions & responsive sheets
├── manifest.json          # PWA manifest (display_override, shortcuts, icons)
├── sw.js                  # Offline Service Worker (gonis-v22)
├── README.md              # Project documentation
├── icons/                 # SVG/PNG app icons & iOS splash screens
├── scripts/               # Import verifier, asset generator & headless CDP test runner
└── js/
    ├── i18n.js            # Complete Georgian & English translation catalogs
    ├── db.js              # IndexedDB wrapper (gonis v2, 30 playable domains + 6 clusters)
    ├── engine.js          # Dynamic Glicko-lite rating, streak/freeze & 5-game daily planner
    ├── fit.js             # 5-step Fit Test calibration flow (800–1200)
    ├── levels.js          # 15-level configs & scoring for all 30 games
    ├── pwa.js             # History state, bottom-sheet drag, edge-swipe back & haptics
    ├── tutorial.js        # Visual diagrams & interactive practice modals
    ├── game-visuals.js    # Custom SVG game cards & icons
    ├── ui.js              # SPA router, playlists, stats radar/heatmap & settings
    └── games/             # base.js + 30 self-contained cognitive game modules
```

## Accessibility (WCAG 2.2 AA)
- Touch targets >= 44 x 44px.
- High-contrast color tokens across 8 themes (`light`, `dark`, `midnight`, `forest`, `warm`, `cyberpunk`, `gameboy`, `zen`).
- Full keyboard playability across all 30 games (`1`–`9`, `Space`, `Enter`, Arrow keys / `WASD`).
- Respects `prefers-reduced-motion`.

## License
MIT

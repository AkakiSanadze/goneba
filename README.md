# „გონების სავარჯიშო“ (Mind Gym)

A free, private, no-login brain-training Progressive Web App (PWA) built with pure vanilla HTML, CSS, and modern JavaScript (ES Modules).

## Overview
Mind Gym provides a 5-minute daily workout across 30 distinct cognitive games spanning 5 major clusters (6 games per category), with 15 progressive difficulty levels each:

### Category Clusters
1. **Memory (მეხსიერება)**:
   - *Memory Grid* (`memory`) — Grid Recall & Flash Memory
   - *Echo Stream* (`nback`) — N-Back Position & Audio Working Memory
   - *Face & Name* (`memory_faces`) — Associative Facial Recognition
   - *Maze Route* (`spatial_path`) — Spatial Path Memory
   - *Memory Juggler* (`ospan`) — Operation Span (Arithmetic + Letter Recall)
   - *Melody Echo* (`simon`) — Audio-Visual Sequence Memory & Ear Training
2. **Attention (ყურადღება)**:
   - *Flanker Focus* (`attention`) — Directional Selective Attention
   - *Quick Tap* (`speed`) — Simple & Choice Reaction Time
   - *Eagle Eye* (`visual_search`) — Conjunction Visual Feature Search
   - *Go / No-Go* (`inhibition`) — Motor & Cognitive Response Inhibition
   - *Object Tracker* (`mot`) — Multiple Object Tracking (Canvas2D)
   - *Triplet SET* (`set_game`) — Multi-Attribute Pattern Recognition
3. **Flexibility & Planning (მოქნილობა და დაგეგმვა)**:
   - *Mind Shift* (`flexibility`) — Stroop Interference & Task Switching
   - *Rail Switcher* (`divided`) — Divided Attention & Dual Path Dispatch
   - *Pipeline Sorter* (`color_flow`) — Dynamic Route Selection
   - *Emergency Dispatch* (`prioritizer`) — Time-Critical Priority Scheduling
   - *Tower Plan* (`tower`) — Tower of London Strategic Planning
   - *Chain Sum* (`pasat`) — Paced Serial Addition Test (PASAT)
4. **Logic & Numbers (ლოგიკა და რიცხვები)**:
   - *Number Series* (`logic`) — Inductive Sequence Pattern Recognition
   - *Chalkboard Duel* (`math`) — Rapid Arithmetic Comparison
   - *Number Sense* (`estimation`) — Non-Symbolic Quantity Estimation
   - *Paper Fold* (`spatial_folding`) — Mental Paper Folding & Punching
   - *Matrix Mystery* (`raven`) — Raven's Progressive Matrices (3x3 Abstract Induction)
   - *Codebreaker* (`codebreaker`) — Mastermind Deductive Elimination
5. **Language & Motor (ენა და კოორდინაცია)**:
   - *Anagram Rush* (`language`) — Morphological & Anagram Reconstruction
   - *Mind Rotation* (`spatial`) — 2D/3D Mental Rotation
   - *Semantic Rush* (`word_chains`) — Semantic Clustering & Categorization
   - *Rhythm Pulse* (`rhythm_tempo`) — Sensorimotor Synchronization & Tapping
   - *Logic Chain* (`syllogism`) — Transitive Syllogistic Deductions
   - *Cube Net* (`cube_net`) — 3D Spatial Folding & Isometric Cube Projections

## Interactive Tutorials
Every game features:
- An illustrated, animated 2–3 step guide.
- An interactive practice trial before the first real round.
- Re-openable at any time via the `?` icon in the gameplay top bar.

## Juicy Game Feel & Audio Design
- **Dual-layer Scoring**: Real-time arcade points, dynamic combo multipliers (x1..x4), speed bonuses, and backed by scientific Elo/Glicko ratings.
- **Procedural Pentatonic Chimes**: Melodic tones synthesized via Web Audio API that climb the pentatonic scale as combos grow.
- **Tactile Haptic Feedback**: Vibrations on mobile devices for hits, errors, and milestone combos.
- **Visual FX**: Smooth floating score pop-ups, celebratory confetti bursts, and subtle screen shakes.

## Privacy & Offline First
- **Zero tracking & zero external dependencies**: No CDNs, no remote tracking, no server communication.
- **100% on-device storage**: All ratings, sessions, streaks, and settings are stored locally in IndexedDB (`gonis` database).
- **Offline-capable**: Includes a Service Worker (`sw.js`, `gonis-v14`) that precaches all app shell assets and 30 games for instant offline loading.
- **Data portability**: Full export and import of all profile and session data as JSON, plus complete local data reset.

## Scientific Honesty Disclaimer
> ეს არის ვარჯიშის პროგრესის მეტრიკა, არა კლინიკური შეფასება. რიცხვები ასახავს ვარჯიშობილ ამოცანებზე პროგრესს და არ ნიშნავს IQ-ს ან სამედიცინო შედეგს.
>
> *This is a practice-progress metric, not a clinical assessment. Scores reflect improvement on trained tasks and do not measure IQ or medical outcomes.*

## Rating & Difficulty Engine
- **Adaptive Rating**: Elo + Glicko-lite rating system with dynamic rating deviation ($rd$).
- **15 Difficulty Levels**: Level 1 accessible to beginners, levels 11–15 introducing master twists and strict limits.
- **Deterministic Daily Planner**: 5 games per day based on UTC date — at most 1 unplayed game per day until all 30 are explored.
- **Streak & Freeze Protection**: Daily streak tracking with automatic freeze mechanics for missed days.

## How to Run Locally

Because ES modules (`type="module"`) and Service Workers require a local HTTP origin, serve the directory using Python's built-in HTTP server:

```bash
# In the project directory:
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your web browser.

## File Structure

```
├── index.html          # Single-page application shell
├── style.css           # Apple-minimal design tokens, dark mode & layout
├── manifest.json       # PWA manifest
├── sw.js               # Offline Service Worker (cache-first, v2)
├── README.md           # Documentation & instructions
├── icons/
│   └── icon.svg        # Scalable vector app icon
└── js/
    ├── i18n.js         # Georgian (default) & English catalogs and helper
    ├── db.js           # IndexedDB wrapper (gonis DB v1, 10 domains)
    ├── engine.js       # Rating calculations, streak logic, and 5-game daily planner
    ├── fit.js          # 5-step initial calibration flow
    ├── ui.js           # Screen router, stats view, settings, and DOM bindings
    └── games/
        ├── base.js     # Shared contract, Pentatonic WebAudio, Haptics & FX
        ├── memory.js   # Memory grid game
        ├── attention.js# Stroop interference game
        ├── speed.js    # Speed reaction game
        ├── logic.js    # Number series game
        ├── spatial.js  # Mental rotation game
        ├── flexibility.js # Mind Shift task switching game
        ├── math.js     # Chalkboard math comparison game
        ├── nback.js    # Echo Stream working memory game
        ├── divided.js  # Rail Switcher Canvas2D multi-tasking game
        └── language.js # Georgian Word Unscramble game
```

## Accessibility (WCAG 2.2 AA)
- Touch targets $\ge 44 \times 44$px.
- High-contrast colors ($\ge 4.5:1$).
- Full keyboard playability across all 5 games (shortcuts [1]–[4], Space, Enter, Arrow keys).
- Respects `prefers-reduced-motion` to disable animations.
- Screen-reader accessible with ARIA live regions and attributes.

## License
MIT

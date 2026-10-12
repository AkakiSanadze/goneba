# „გონების სავარჯიშო“ (Mind Gym)

A free, private, no-login brain-training Progressive Web App (PWA) built with pure vanilla HTML, CSS, and modern JavaScript (ES Modules).

## Overview
Mind Gym provides a 5-minute daily workout across 5 cognitive domains:
1. **Memory (მეხსიერება)** — *თავსაფრული ბადე* (Grid Recall)
2. **Attention (ყურადღება)** — *ფერის სიტყვა* (Stroop Color-Word Interference)
3. **Speed (სიჩქარე)** — *სვლა სიჩქარეზე* (Quick Tap Reaction)
4. **Logic (ლოგიკა)** — *რიცხვთა ნიმარი* (Number Series Pattern Recognition)
5. **Spatial (სივრცითი)** — *ბრუნვა გონებაში* (2D Mental Rotation of Polyominoes)

## Privacy & Offline First
- **Zero tracking & zero external dependencies**: No CDNs, no remote tracking, no server communication.
- **100% on-device storage**: All ratings, sessions, streaks, and settings are stored locally in IndexedDB (`gonis` database).
- **Offline-capable**: Includes a Service Worker (`sw.js`) that precaches all app shell assets and games for instant offline loading.
- **Data portability**: Full export and import of all profile and session data as JSON, plus complete local data reset.

## Scientific Honesty Disclaimer
> ეს არის ვარჯიშის პროგრესის მეტრიკა, არა კლინიკური შეფასება. რიცხვები ასახავს ვარჯიშობილ ამოცანებზე პროგრესს და არ ნიშნავს IQ-ს ან სამედიცინო შედეგს.
>
> *This is a practice-progress metric, not a clinical assessment. Scores reflect improvement on trained tasks and do not measure IQ or medical outcomes.*

## Rating & Difficulty Engine
- **Adaptive Rating**: Elo + Glicko-lite rating system with dynamic rating deviation ($rd$).
- **Learning Sweet Spot**: Dynamic difficulty level selection ($L \in [1..10]$) targeting an expected success rate of 70–75%.
- **Deterministic Daily Planner**: 3 games per day based on UTC date — prioritizing the two lowest-rated skill domains and one rotating domain.
- **Streak & Freeze Protection**: Daily streak tracking with automatic freeze mechanics for missed days and freeze regeneration (+1 per 7 days completed, max 2).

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
├── sw.js               # Offline Service Worker (cache-first)
├── README.md           # Documentation & instructions
├── icons/
│   └── icon.svg        # Scalable vector app icon
└── js/
    ├── i18n.js         # Georgian (default) & English catalogs and helper
    ├── db.js           # IndexedDB wrapper (gonis DB v1)
    ├── engine.js       # Rating calculations, streak logic, and session planner
    ├── fit.js          # 5-step initial calibration flow
    ├── ui.js           # Screen router, stats view, settings, and DOM bindings
    └── games/
        ├── base.js     # Shared contract, WebAudio feedback & countdown
        ├── memory.js   # Memory grid game
        ├── attention.js# Stroop interference game
        ├── speed.js    # Speed reaction game
        ├── logic.js    # Number series game
        └── spatial.js  # Mental rotation game
```

## Accessibility (WCAG 2.2 AA)
- Touch targets $\ge 44 \times 44$px.
- High-contrast colors ($\ge 4.5:1$).
- Full keyboard playability across all 5 games (shortcuts [1]–[4], Space, Enter, Arrow keys).
- Respects `prefers-reduced-motion` to disable animations.
- Screen-reader accessible with ARIA live regions and attributes.

## License
MIT

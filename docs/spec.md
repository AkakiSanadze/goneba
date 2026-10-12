# BUILD SPEC: „გონების სავარჯიშო“ (Mind Gym) — PWA brain-training web app

Build a complete, production-quality Progressive Web App in the current directory using ONLY vanilla HTML/CSS/JavaScript (ES modules). No frameworks, no build step, no external CDN dependencies — everything must work offline from local files.

## Mission
A free, private, no-login brain-training web app that beats Lumosity on honesty, privacy and accessibility. All data stays on the user's device (IndexedDB). Default language: Georgian (ka) with an English (en) toggle. Apple-minimal design.

## Hard constraints
1. No login, no account, no server calls, no analytics, no tracking. localStorage + IndexedDB only.
2. Must work fully offline after first load (Service Worker, cache-first).
3. All user-facing text via i18n catalogs (ka + en), Georgian is default. Every visible string must come from the catalog — NO hardcoded text in HTML/JS.
4. Apple-minimal design (see Design tokens below). One theme: light base + automatic dark via prefers-color-scheme, same tokens. Accent color used sparingly.
5. Accessibility: WCAG 2.2 AA — contrast ≥4.5:1, touch targets ≥44px, no information by color alone, keyboard-playable games, honors prefers-reduced-motion, focus-visible states.
6. Performance: total initial JS < 250KB, games lazy-loadable, 60fps gameplay via requestAnimationFrame / CSS where possible.
7. Honesty rule: NEVER claim medical or IQ benefits. Include the disclaimer strings below wherever scores are shown.

## File structure (create exactly these)
```
index.html          — single-page shell, all screens as <section> views
style.css           — all styles, CSS custom properties
manifest.json       — PWA manifest (name გონების სავარჯიშო / Mind Gym, standalone, theme_color #0a84ff-ish per tokens, icons: generate simple SVG->PNG? use inline SVG icon file icon.svg + maskable png not required)
sw.js               — service worker: precache all app shell files, cache-first
icons/icon.svg      — simple brain/spark logo in accent color
js/i18n.js          — catalogs + t() helper + language toggle persistence
js/db.js            — IndexedDB wrapper (stores below), export/import JSON
js/engine.js        — Elo + Glicko-lite rating, item selection, session planner, streak logic (UTC dates)
js/fit.js           — Fit Test flow (calibration)
js/ui.js            — screen router, rendering, stats view, settings
js/games/memory.js
js/games/attention.js
js/games/speed.js
js/games/logic.js
js/games/spatial.js
js/games/base.js    — shared GameBase contract (below)
README.md           — short description, how to run locally, privacy statement
```

## Data model (IndexedDB, DB name "gonis", version 1)
```
profile:   { id:"local", createdAt, lang:"ka"|"en", settings:{reduceMotionAuto, soundOn:true} }
skills:    { domain:"memory"|"attention"|"speed"|"logic"|"spatial", rating:1000, rd:200, played:0, lastPlayedAt, bestScore }
sessions:  auto-increment { game, domain, startedAt, endedAt, level, correctRatio, medianRtMs, score, ratingBefore, ratingAfter }
streak:    { current:0, longest:0, freezesLeft:1, lastDayUTC:null, freezeEarnedAt }
dailyPlan: { dayUTC, games:[game ids], completed:[game ids] }
```

## Rating engine (js/engine.js) — implement EXACTLY
- Per-domain user rating R (start 1000) and rating deviation rd (start 200, Glicko-lite).
- Game difficulty level L ∈ [1..10]; item rating Ri = 940 + L*40.
- Expected score: E = 1 / (1 + 10^((Ri − R)/400)). Actual score A = correctRatio ∈ [0,1].
- Update: R' = R + K·(A − E) with K = 24; rd' = clamp(rd − 8·(1−|A−E|) , 45, 350). rd also grows +6 per full UTC day of inactivity for that domain (compute lazily on load).
- Level selection: pick smallest L where predicted E ≤ 0.75 for the domain (target ~70–75% success = learning sweet spot). Cold start (played < 3 in domain): L = 2, then use rating.
- Session planner: daily plan = 3 games/day: two games from the two LOWEST-rated domains, one random other; deterministic per UTC day (seed = dayUTC). If user finishes plan, allow unlimited extra "practice" plays.
- Streak: completing the full daily plan marks the UTC day. current++ if lastDayUTC was yesterday, else reset to 1 (or if today already counted, unchanged). longest = max. Freeze: if user misses a day and freezesLeft > 0, auto-consume 1 freeze on next open and keep the streak. freezesLeft regenerates up to max 2, +1 per 7 completed days.
- Store everything with UTC dates (new Date().toISOString().slice(0,10)).

## Game contract (js/games/base.js)
Every game module exports: `{ id, domain, mount(root, params, onFinish), defaultParams() }`. onFinish(result) with `{ correctRatio:0..1, medianRtMs, score:0..100, level }`. Games show their own countdown (3-2-1) start, are keyboard + touch playable, and clean up timers on unmount.

## The 5 games — exact mechanics
1. memory (დამახსოვრება): A grid (level 1-3: 3x3; 4-6: 4x4; 7-10: 5x5) flashes N highlighted tiles (N = level+2, min 3) for 1200−level·80 ms, then the user must tap exactly those tiles. 8 rounds per session. correctRatio = correct rounds/8. Score scales with level and speed.
2. attention (ყურადღება — Stroop): A color-word (from: წითელი/red, ლურჯი/blue, მწვანე/green, ყვითელი/yellow) is printed in a DIFFERENT ink color (level ≥4: sometimes congruent as a trap). User taps the button matching the INK color. 20 trials, per-trial limit 3000−level·150 ms. correctRatio = correct/20; medianRtMs from correct trials.
3. speed (სიჩქარე — reaction): Targets (circles) appear one at a time at random positions in a play area; tap as fast as possible before it disappears (lifetime 2200−level·150 ms; target radius 56−level·2 px). 12 targets. correctRatio = hit/12; medianRtMs = median hit reaction times. Score favors low median RT.
4. logic (ლოგიკა — number sequences): Show a sequence following one rule (level 1-3: arithmetic +a; 4-6: geometric ×a or alternating +a,−b; 7-10: fibonacci-like or two interleaved rules). User picks the next number from 4 options. 10 puzzles per session, no time limit but RT recorded. correctRatio = correct/10.
5. spatial (სივრცითი — mental rotation): Render a random polyomino shape (composed of 4-7 squares) rotated by angle θ (level 1-3: θ ∈ {0,90,180,270}; 4-10: θ ∈ {30,60,120,...}). Among 4 options (one is the same shape rotated, distractors are mirrored or different shapes), pick the matching one. Render on canvas or inline SVG. 10 items; correctRatio = correct/10.

## Fit Test (js/fit.js)
On first run: a friendly 5-step calibration — one short round of each game (3 trials/rounds only, fixed level 2). After finishing, seed each domain's rating from performance: rating = 760 + 240·correctRatio (clamped 800–1300), rd = 180. Then show a results summary screen (per-domain bars) and land on Home.

## Screens (SPA views in index.html)
1. **Home**: app name, today's date (localized), streak flame count with freeze indicator, "დღევანდელი ვარჯიში" card listing today's 3 games with per-game status (done/ready), big primary button "დაიწყე ვარჯიში", below: small links "სტატისტიკა", "პარამეტრები", "ყველა თამაში". If Fit Test not done → Home shows intro hero + "დაიწყე კალიბრაცია" instead.
2. **Game screen**: game title, domain tag, level indicator, progress (round x/y), abort (X) button with confirm, then result screen: score, correct %, median RT (if applicable), rating change (+Δ animated), "კვლავ" / "მთავარზე".
3. **Stats**: per-domain cards: rating number, level, sparkline of last 20 sessions (tiny inline SVG), sessions played; total sessions; streak stats. Prominent disclaimer block (strings below).
4. **All games**: list of 5 games with domain, best score, "ითამაშე" (practice anytime).
5. **Settings**: language toggle (ქართული/English), sound on/off, export data (downloads JSON), import data (file input), reset all data (double confirm). Privacy note text.

## Design tokens (Apple-minimal)
```
--bg:#fafafa; --bg2:#f2f2f7; --panel:#ffffff; --tx:#1d1d1f; --tx2:#6e6e73;
--accent:#0a84ff; --ok:#34c759; --warn:#ff9f0a; --danger:#ff3b30;
dark (prefers-color-scheme): --bg:#000; --bg2:#1c1c1e; --panel:#1c1c1e; --tx:#f5f5f7; --tx2:#98989d;
--radius:16px; cards radius 16, buttons full pill; hairline borders 1px solid rgba(0,0,0,.08) / rgba(255,255,255,.12);
font: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', 'Noto Sans Georgian', sans-serif;
Headings weight 700, letter-spacing -0.02em; body 400, line-height 1.6.
Section padding generous (≥48px mobile), one idea per screen, no clutter. Subtle transitions 250ms ease-out; honor prefers-reduced-motion (disable animations).
```

## i18n catalogs — use EXACTLY these strings (ka and en)
ka:
- app.name: „გონების სავარჯიშო“
- tagline: „შენი გონება — შენს მოწყობილობაზე“
- intro.p1: „ყოველდღიური 5-წუთიანი ვარჯიში მეხსიერების, ყურადღების, სიჩქარის, ლოგიკისა და სივრცითი აღქმისთვის. უფასოდ, რეგისტრაციის გარეშე.“
- intro.p2: „შენი შედეგები მხოლოდ შენს მოწყობილობაზე ინახება — არავითარი ანგარიში, არავითარი თვალყური.“
- fit.start: „დაიწყე კალიბრაცია“ — fit.title: „საწყისი კალიბრაცია“ — fit.desc: „5 მოკლე სავარჯიშო — დავადგინოთ შენი საწყისი დონე. დაახლოებით 5 წუთი.“
- home.today: „დღევანდელი ვარჯიში“; home.start: „დაიწყე ვარჯიში“; home.done: „დღეს უკვე შეასრულე! შეგიძლია დამატებითი ვარჯიშიც.“
- streak.days: „დღე“ ; streak.freeze: „გაყინული დღე გამოყენებული“
- domains: memory „მეხსიერება“, attention „ყურადღება“, speed „სიჩქარე“, logic „ლოგიკა“, spatial „სივრცითი აღქმა“
- games.names: memory „თავსაფრული ბადე“, attention „ფერის სიტყვა“, speed „სვლა სიჩქარეზე“, logic „რიცხვთა ნიმარი“, spatial „ბრუნვა გონებაში“
- ui.stats „სტატისტიკა“, ui.settings „პარამეტრები“, ui.games „ყველა თამაში“, ui.home „მთავარი“, ui.play „ითამაშე“, ui.again „კვლავ“, ui.homeBtn „მთავარზე“, ui.cancel „გაუქმება“, ui.exitConfirm „დავტოვოთ ვარჯიში? შედეგი არ შეინახება.“
- result.score „ქულა“, result.correct „სიზუსტე“, result.rt „საშუალო რეაქცია“, result.ratingChange „რეიტინგის ცვლილება“, result.level „დონე“
- stats.title „შენი პროგრესი“, stats.sessions „სულ სესიები“, stats.rating „რეიტინგი“, stats.level „დონე“, stats.best „საუკეთესო ქულა“
- disclaimer: „ეს არის ვარჯიშის პროგრესის მეტრიკა, არა კლინიკური შეფასება. რიცხვები ასახავს ვარჯიშობილ ამოცანებზე პროგრესს და არ ნიშნავს IQ-ს ან სამედიცინო შედეგს.“
- settings.title „პარამეტრები“, settings.lang „ენა“, settings.sound „ხმა“, settings.export „მონაცემების გატანა (JSON)“, settings.import „მონაცემების ჩატანა“, settings.reset „ყველაფრის წაშლა“, settings.resetConfirm „დარწმუნებული ხარ? ეს შეუქცევადია.“, settings.privacy „მთელი მონაცემები ინახება მხოლოდ ამ მოწყობილობაზე. არავითარი ანგარიში, არავითარი გადაგზავნა.“
- misc.days „დღე“
en:
- app.name: „Mind Gym“; tagline: „Your mind, your device“
- intro.p1: „A daily 5-minute workout for memory, attention, speed, logic and spatial skills. Free, no sign-up.“
- intro.p2: „Your results stay on your device only — no account, no tracking.“
- fit.start „Start calibration“, fit.title „Initial calibration“, fit.desc „5 short exercises to find your starting level. About 5 minutes.“
- home.today „Today's workout“, home.start „Start workout“, home.done „Done for today! Extra practice is always available.“
- domains: memory Memory, attention Attention, speed Speed, logic Logic, spatial Spatial
- games.names: memory „Grid Recall“, attention „Color Word“, speed „Quick Tap“, logic „Number Series“, spatial „Mind Rotation“
- ui: Stats, Settings, All games, Home, Play, Again, Home, Cancel, „Leave the workout? Results won't be saved.“
- result: Score, Accuracy, Reaction, Rating change, Level
- stats: Your progress, Total sessions, Rating, Level, Best score
- disclaimer: „This is a practice-progress metric, not a clinical assessment. Scores reflect improvement on trained tasks and do not measure IQ or medical outcomes.“
- settings: Settings, Language, Sound, Export data (JSON), Import data, Delete everything, „Are you sure? This cannot be undone.“, „All data is stored only on this device. No account, no transmission.“
- misc.days „days“
(Extend with any additional needed strings in the same style — but every visible string must exist in BOTH catalogs.)

## PWA
- manifest.json: name „გონების სავარჯიშო“, short_name „გონება“/en via lang, display standalone, start_url "./index.html", background_color/theme_color from tokens, icons: icon.svg (any + maskable if easy).
- sw.js: version const, precache list of all files, cache-first with network fallback, skipWaiting + clients.claim, clean old caches on activate.
- index.html registers SW and shows a subtle "offline-ready" state is NOT needed — keep silent.

## Sound
Tiny WebAudio blips for correct/wrong/round-end (no audio files), gated by settings.sound. Respect system silent defaults; keep volumes low.

## README.md
Short: what it is, privacy statement, how to run (python3 -m http.server), structure, license MIT.

## Final instruction
Implement everything above fully — no placeholders, no TODOs. All games fully playable and polished. When done, list every file you created with its size, and verify the files you create actually exist before finishing.

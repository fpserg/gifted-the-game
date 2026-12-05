# UI-A (#94) correction cycle 3 evidence

PR #95 HEAD 988d54033db22a376195ff39625461beebe39ff6 (`ui-a-visual.json`; screens from d8c5cb2 — the only later change is the checker, UI files identical). `check-ui-a-visual.cjs --out` (Chrome/153.0.8010.12 headless, DPR 2), all 2300 rows PASS (`ui-a-visual.json`).

- `*-placed-4.jpg` — 4 placed cards per side on every lane, all 10 viewports (MAJOR-2, every card ≥ 44×44).
- `*-list7-view.jpg`, `*-lane-view.jpg` — «Посмотреть игровой стол» / View game board during a list and a lane choice: board, location rules and own hand visible, «Вернуться к выбору» (HOLD-1/2, UI-06 minimum).
- `*-choice-list7-ast.jpg`, `*-choice-board.jpg`, `*-cards-longest.jpg`, `*-midgame.jpg` — choice states and regression screens.
- PNG — single screens of the smallest / previously failing sizes.

Emulation only: physical iPhone, Safari/PWA standalone, iOS install/update and safe areas are NOT RUN.

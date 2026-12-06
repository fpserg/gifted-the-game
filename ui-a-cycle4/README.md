# UI-A (#94) correction cycle 4 evidence

PR #95 HEAD e648bedf3b600aa85ab12a792fe8e6a0c810fa88. `check-ui-a-visual.cjs --out` (Chrome/153.0.8010.12 headless, DPR 2): all 2500 rows PASS (`ui-a-visual.json`).

- `*-placed-4.jpg`, `*-placed-4-hidden.jpg` — 4 placed cards per side, opponent face up / face down, all 10 sizes (MAJOR-3: effective own target ≥ 44×44, no foreign cover).
- `*-rotated.jpg`, `ru-320x568-rotated.png`, `en-360x740-rotated.png` — landscape after rotation (568×320, 740×360): placed cards above the hand.
- `*-list7-view.jpg`, `*-lane-view.jpg`, `*-choice-board.jpg` — UI-06 minimum and choices.
- `si-probe-320-K4-before-after.png` — SI probe (`tools/major2.cjs`, 320×568 RU, 4 cards per side): 988d540 vs e648bed.
- `si-probes/` — SI tools re-run on `git archive e648bed`: `major3-sweep-e648bed.txt` (80 configurations, every card ≥ 44, no cover; the EN "bad" entries are the probe's own regex, which does not match the English text «The enemy card hasn’t been revealed yet.»), HOLD (12 runs, 27 steps each, all ok), drag during a choice (`drag-988d540-*` PLACED vs `drag-e648bed-*` no).

Emulation only: physical iPhone, Safari/PWA standalone, iOS install/update and safe areas are NOT RUN.

# UI-A (#94) cycle 4, Architect HOLD 7454502983 — evidence

PR #95 HEAD 321481dfc7a581e84720bb90f1bd97e2752c1ac4. `check-ui-a-visual.cjs --out` (Chrome/153.0.8010.12 headless, DPR 2): all 2540 rows PASS (`ui-a-visual.json`), including A-OPPNAME and the no-occlusion rule without tolerance.

- `*-midgame.jpg`, `*-placed-4*.jpg`, `*-rotated.jpg`, `*-list7-view.jpg`, `*-choice-list7-ast.jpg` — the opponent's faction name visible on every size (portrait < 360 px: in the opponent's row; 667×375: top bar; 568×320: top of the command column).
- `si-probe-320-K4-988d540-vs-321481d.png` — SI probe `tools/major2.cjs`, 320×568 RU, 4 cards per side.
- `si-probes/` — SI tools re-run on `git archive 321481d`: MAJOR-3 sweep 80 configurations (every card ≥ 44, no cover; EN "bad" entries are the probe's own regex vs «The enemy card hasn’t been revealed yet.»), HOLD 12 runs (all steps ok), drag during a choice (all `no`), hand selection during a pending choice on `f07b0d2` and `321481d` (identical: selection toggles, state/RNG/choice unchanged).

Emulation only: physical iPhone, Safari/PWA standalone, iOS install/update and safe areas are NOT RUN.

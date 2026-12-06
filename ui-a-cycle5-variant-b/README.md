# UI-A (#94) cycle 5 — variant B prototype measurement (Architect 7463242425)

Prototype: branch `wip/ui-a-94-cycle5-variant-b` @ 49cce7a (not a PR candidate; PR #95 stays at 321481d).
SI harness `probe95b.cjs` (inspector-pr95-321481d), Chrome 153 headless, 320×568, DPR 2, safe areas emulated.

- `tools/sweep4.js`/`sweep5.js` — 504 ordered location triples × lane status (none / ⛔ blocked / ⏸ suppressed) ×
  density (4+4, 3+3 left, 0) × hand (0, 7) × info (hint, longest description) × log (none, two lines) = 36 288 states
  per language and inset; fails on document scroll, anything outside the safe area, clipped required text
  (location name/rule/score, hand card names, opponent name, buttons, energy), info scrolling without the track, info
  below 3 lines, last description line unreachable.
- `results/` — per-class worst values.
- `statebl.js` + `brk.cjs` and PNG — the worst state (Treasury/Forge/Waste, 4+4, ⛔ status, longest description,
  two-line log, 7 cards) on 321481d (`bl321481d120`), the prototype (`blwt120`, `blwt020` without status) and the
  B1 experiment (bounded rule text + full hand names, `blb1120`).
- `nm.cjs` — hand card names: «Великая машина» needs four lines (57 px + padding); A's 52–70 px hand cards clip it
  (main: 86 px).

Physical iPhone, Safari/PWA standalone and real safe areas: NOT RUN.

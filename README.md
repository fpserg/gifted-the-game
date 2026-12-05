# Secondary Inspector — PR #95 re-inspection cycle 3 (UI-A, #94), HEAD `988d54033db22a376195ff39625461beebe39ff6`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless, mobile + touch emulation (DPR 2), seeded Math.random.
Trees by `git archive`: `f07b0d2` (main), `4247a32` (prior candidate), `988d540` (HEAD).

| Area | Files |
|---|---|
| Probe with real CDP touch/keys (`Input.dispatchTouchEvent`, `Input.dispatchKeyEvent`) | `tools/probe95b.cjs` |
| MAJOR-2 / MAJOR-3: effective own hit square (elementFromPoint, 2 px grid, max inscribed square), coverage by other elements, real taps centre + 4 corners, 1–4 cards per side per lane, 10 sizes × RU/EN | `tools/placedK*.js`, `tools/major2.cjs`, `tools/sweep-m2.sh`, `major/summary-988d540.txt`, `major/*.out` |
| MAJOR-3 diagnosis and comparison main / 4247a32 / HEAD at 320×568 | `tools/m2diag.cjs`, `major/diag320-diag.png`, `hold/m3-320-compare.png`, `major/*-320-K*-board.png` |
| HOLD-1/2 UI-06 minimum: 3 view/return rounds, attempted taps/drag/keys while viewing, rotation, last option by real touch after touch scroll, RU/EN × 6 sizes | `tools/hold-setup.js`, `tools/hold.cjs`, `hold/*.out`, `hold/*viewing.png` |
| Pre-existing: drag from hand places a card while a choice is pending (main and HEAD) | `tools/dragchoice*.cjs`, `hold/drag*.out` |
| CI run 47512886989 | `logs/*` |

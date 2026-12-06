# UI-A (#94) cycle 5 — MAJOR-4 measurement (BLOCKED report)

Measured on `git archive 321481d` (PR #95 HEAD, unchanged) and on an uncommitted experimental copy
(`experiment-max-compaction.css.diff`: every compaction that keeps ≥ 13 px text, ≥ 44 px targets, all texts and no
masking). Chrome 153 headless, 320×568, DPR 2, safe areas by `Emulation.setSafeAreaInsetsOverride` (emulation),
SI harness `tools/probe95b.cjs` from `inspector-pr95-321481d`.

- `tools/sweep2.js` — in-page sweep: all 504 ordered location triples × density (4+4 every lane, 3+3 left lane,
  0+0, 1+1, 2+2) × own hand (0, 1, 7) × info (hint, longest description `a10`) × log (none, two long lines);
  30 240 states per language and inset. Overflow = max(document scroll, bottom of required elements − safe bottom,
  safe top − top of required elements).
- `results/s2-<tree>-<lang>-<inset>.json` — worst per state class.
- `tools/state2.js` + `tools/brk.cjs` — the single worst state with a per-row height breakdown.
- PNG — the worst state on 321481d, with the maximum compaction, and with the maximum compaction plus full hand names
  and the two-line log.

Physical iPhone, Safari/PWA standalone and real safe areas: NOT RUN.

# Secondary Inspector — PR #95 (UI-A, #94), HEAD `803d941fd16c110e6a9cacf705b8d7897c69b1ab` — evidence

Evidence-only orphan branch (no repository code). Linux 2 CPU / 8 GB, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless,
CDP pipe, mobile emulation DPR 2, real `Input.dispatchTouchEvent`, `Emulation.setSafeAreaInsetsOverride`.
Trees by `git archive`; worktrees: HEAD (`/home/claude/pr95f`), 47d8b92, UI_HIST 81e3413.

* `logs/full/summary.txt`, `logs/node/summary.txt`, `logs/hist/summary.txt` — every suite step with its exit code and duration
  (drivers: `tools/full.sh`, `tools/node.sh`, `tools/after.sh`; strictly sequential).
* MAJOR-6: `tools/jsetup2.js` + `jafter5.cjs` + `jrun.sh` (phases, both directions, line-box clip), results `logs/jm.txt`, `logs/jm/`;
  old HEAD reproduction `logs/j-old/`, `logs/j-t3old/`; geometry `logs/jgeo/`, `logs/jh/`; montage `logs/shots/`.
* Deck counter / empty hand: `tools/var.cjs`, `hitbestH1.js`, `sweepH1.sh`, `occl.cjs`, `cardsz.js` → `logs/var.txt`, `logs/hitH1.txt`.
* PWA: `tools/stale.cjs`, `stale2.cjs` → `logs/full/pwa-own-*.json`, `logs/node/pwa-progress-*.json`.
* Ledger ≥20 % trace: `tools/trace.cjs` → `logs/ledger/trace.json`. CI logs: `logs/ci/`.

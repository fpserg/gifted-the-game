# Secondary Inspector — PR #95 (UI-A / UI-01, #94), HEAD `4fb5158b5330c89ece7d12c890a18112c6aeb5b2`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless, mobile emulation (DPR 2).
Trees: `f07b0d2` (main/base) and `4fb5158` (HEAD) via `git archive`; seeded `Math.random`.

| Area | Files |
|---|---|
| Probe (loads a tree, starts a match, runs a scenario script, screenshot + JSON) | `tools/probe95.cjs` |
| MAJOR-1: Astromancer card choice (`UI_VIEW.chooseCard('list-card', …)`, 3 real deck cards) in `#info`, main vs HEAD, RU 390×844/375×667, EN 844×390/667×375/320×568/768×1024 | `tools/astro3.js`, `astro/*.json`, `astro/*.png`, `astro/astro-390-compare.png` |
| Card / location info in the 3-line `#info` (all 36 cards × 3 factions; all 9 locations), rules on the board | `tools/cardinfo.js`, `tools/locinfo.js`, `tools/boardrule.js`, `info/*.json` |
| Full B0-S APPROVED on HEAD: exit 0, GATE PASS 7/7 | `logs/b0s-approved.log` |
| CI run 47395025726 job logs | `logs/ci-*.log` |

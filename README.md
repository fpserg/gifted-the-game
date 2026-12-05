# Secondary Inspector — PR #95 re-inspection (UI-A, #94), HEAD `4247a32f6306fb27bbffeb59ba69abcb33e929ef`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless, mobile emulation (DPR 2); seeded Math.random.
Trees by `git archive`: `f07b0d2` (main) and `4247a32` (HEAD).

| Area | Files |
|---|---|
| MAJOR-2: placed board cards (tap = take back / inspect), 2 and 2×2 per side, 9 viewports, main vs HEAD | `tools/placed*.js`, `placed/*.json`, `placed/placed-320-compare.png` |
| MAJOR-1 re-check (geometry): list-card 1–7, optional/required refusal, RU/EN × 9 viewports | `tools/choiceN.js`, `choice/choice-*.json` |
| Hand / location rules hidden during list-card | `tools/choicehide.js`, `choice/hide-*.json` |
| MINOR-1: 36 cards × RU/EN, panel overflow + document scroll | `tools/cardinfo*.js`, `choice/card*.json` |
| CI run 47448339517 | `logs/*` |

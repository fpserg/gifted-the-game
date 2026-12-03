# Secondary Inspector — PR #93 re-inspection 3 (UI-P1, #91), HEAD `396850df911c308f00e832a3bbc13a7e28b8a38c`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless.

| Area | Files |
|---|---|
| Own controls M1–M12, Q3–Q7, X1–X10, X12/X13 on copies of 396850d | `tools/own3.sh`, `tools/x12.sh`, `own3/summary.md`, `own3/*.log` |
| Pixel proof of the fail-open X12 (exit 0 COMPLETE, #end invisible) | `px/x12-fail-open.png`, `px/X12-match.png`, `px/base-match.png` |
| `--only-controls=N6` (partial) exit 0, N6 count, T 10/10, R 182/182 | `logs/partial-controls.log` |
| G6 duplicate-key controls | `registry/*.log` |
| P1 record reproduced byte-identical; full matrix RU/EN + oracle 182/182 | `logs/rec.log`, `logs/hist-p1-mine.json`, `logs/m-head.log` |
| CI run 47053835713 job logs | `logs/ci-*.log` |

Oracle = verbatim copy of the inspector's own `8c5e0da:tools/matrix.cjs`. Physical iPhone / safe areas: NOT RUN.

# Secondary Inspector — PR #93 re-inspection (UI-P1, #91), HEAD `bcf29355b4915eadb79daefd0615925493a10997`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless.

| Area | Files |
|---|---|
| MINOR-C own controls (5 positive, 12 negative) on copies of bcf2935 | `tools/own2.sh`, `own2/summary.md`, `own2/*.log` |
| Pixel proof: M5–M8 pixel-identical to M2 (flagged gone) but exit 0 | `px/minorc-evasions-390x844.png`, `px/*-match.png`, `tools/clip-probe.cjs` |
| NIT-A + pin/forgery controls 21/21 | `tools/pins2.sh`, `logs/pins.txt`, `pins/*.log` |
| Closed registry controls G1–G10 (before browser) | `registry/*.log` |
| Full B0-S APPROVED on HEAD: exit 0, GATE PASS 7/7 | `logs/approved-check.log` |
| P1 record reproduced byte-identical; full matrix 182/182 | `logs/rec.log`, `logs/hist-p1-mine.json`, `logs/m-head.log` |
| CI run 46980137157 job logs | `logs/ci-*.log`, `logs/jobs.tsv` |

Oracle = verbatim copy of the inspector's own `8c5e0da:tools/matrix.cjs`. Physical iPhone / safe areas: NOT RUN.

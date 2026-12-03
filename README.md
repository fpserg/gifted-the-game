# Secondary Inspector — PR #93 re-inspection 4 (UI-P1, #91), HEAD `239b0faf5f53df801998a4e2c233647576d60160`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless.

| Area | Files |
|---|---|
| MINOR-D own controls D1–D7, L1/L2 and period sweep S (toggle of #bottom behind an invisible #end) | `tools/own4-*.sh`, `own4/summary.md`, `own4/sweep*.txt`, `own4/*.log` |
| Fail-open reports: S3/S4 (150 ms) exit 0 COMPLETE with #end decided visible; D4-170 per-scenario false decisions | `own4/S3-toggle-150ms.ui-matrix.json`, `own4/S4-toggle-150ms.ui-matrix.json`, `own4/D4-toggle-170ms-behind-raster-end.ui-matrix.json` |
| Pixel proof (#end not painted, matrix PASS) | `px/s150-fail-open.png`, `px/S150-match.png` |
| MINOR-E own CLI controls; selected failing control → exit 1 | `logs/cli-own.txt`, `logs/e-fail.log` |
| CI run 47103973987 job logs | `logs/ci-*.log` |

Oracle = verbatim copy of the inspector's own `8c5e0da:tools/matrix.cjs`. Physical iPhone / safe areas: NOT RUN.

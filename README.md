# Secondary Inspector — PR #93 re-inspection 5 (UI-P1, #91), HEAD `d5fcf09b2ace21fc6b33675c577351c5c54b5714`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless.

| Area | Files |
|---|---|
| MINOR-D focused controls: own periodic toggles 40…1000 ms, phase/timeout-chain/rAF/CSS-steps variants, GIF (unsupported), X13, positives; scaled-raster G1–G3 | `tools/own5-f.sh`, `tools/own5-g.sh`, `own5/summary.md`, `own5/decisions.txt` |
| Repeated M1–M12, Q3–Q7, X1–X10 | `tools/own5-mqx.sh`, `own5mqx/summary.md` |
| 2/255 tolerance: instrumented copy of the tool (comparison logging only), histogram of decision and non-decision diffs | `tools/tolerance-instrumented-copy.cjs`, `tol/*` |
| Frozen P1 record reproduced byte-identical; full matrix RU/EN + oracle | `logs/rec.log`, `logs/hist-p1-mine.json`, `logs/m-head.log` |
| Full `--controls` (61/10/10/182) | `logs/controls.log` |
| Concurrency: 2 matrices + `--launch-controls` at once | `iso/*` |
| CI run 47228026230 job logs | `logs/ci-*.log` |
| Run order and times | `logs/chain.txt` |

Oracle = verbatim copy of the inspector's own `8c5e0da:tools/matrix.cjs`. Physical iPhone / safe areas: NOT RUN.

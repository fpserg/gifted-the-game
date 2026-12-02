# Secondary Inspector — PR #93 (UI-P1, Issue #91), HEAD `fb9141cdf552659dedbf4194825b99d59373db4e`

Evidence-only orphan branch (no product code). Environment: Linux, 2 CPU, Node v22.23.5, Google Chrome for Testing
153.0.8010.12 headless. Matrix runs without proxy variables. Results of the Builder are not counted as independent.

| Area | File(s) |
|---|---|
| Approved-mode full B0-S `--check` on HEAD (exit 0, GATE PASS 7/7) | `logs/approved-check.log` |
| Independent candidate: P0 tool (6f6f6d8 worktree) `--write` on a git worktree of 1a5e883 | `logs/write.log`, `logs/cand-1a5e883.json` |
| Own pin / verdict / CLI controls on copies of fb9141c | `tools/pins.sh`, `logs/pins.txt`, `pins/*.log` |
| P1 record reproduced (`--record` on UI_HIST 81e3413) | `logs/rec.log`, `logs/hist-p1-mine.json` |
| Full matrix RU/EN + oracle on HEAD | `logs/m-head.log`, `logs/m-head-ui-matrix.json` |
| Builder `--controls` re-run by the inspector | `logs/controls.log` |
| Own matrix controls (MINOR-A/B, replacements, clipping, hangs) | `tools/own.sh`, `own/summary.md`, `own/*.log` |
| Parallel isolation + freezes (2 matrices, `--launch-controls`, frozen browser, frozen renderers at once) | `tools/iso.sh`, `tools/freeze-*.sh`, `iso/*` |
| Fast checks on HEAD | `logs/fast-*.log`, `logs/medallion.log` |
| GitHub Actions run 46949430621 job logs | `logs/ci-ui-contract.log`, `logs/ci-alpha.log` |
| Historical B0 v1 6/6, 15 controls, AI-only 4/4 (run on 4180750; dependencies byte-identical) | `logs/carried-4180750-*.log` |

Oracle authorship: `tools/ui-2.0/label-pixel-oracle.cjs` is a verbatim copy of the inspector's own evidence file
`8c5e0da:tools/matrix.cjs` — not an independent oracle of a third party. Physical iPhone / safe areas: NOT RUN.

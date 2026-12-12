# Secondary Inspector — PR #95 (UI-A, #94), HEAD `47d8b921bd8ab2e34e6d9a17c48b160f29b13d61` — evidence (Fail Fast)

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless, CDP pipe,
mobile emulation DPR 2, touch emulation, `Emulation.setSafeAreaInsetsOverride`, seeded Math.random. Trees by `git archive`
(47d8b92, 72b6d06, 217f764, 72f3afb). No PR test code used for the inspector's own probes (only the PR's
check-ui-a-visual --pwa and check-ui-a-fit --only for reproduction).

| Area | Tools | Logs |
|---|---|---|
| Dense board (MAJOR-4, hit, fonts, fixed elements, board-only scroll) — 18 profiles × 72 states | tools/dense.js, tools/an-dense.cjs | logs/dense, logs/dense-an1.txt |
| Best reachable effective target per placed card over board scroll | tools/hitbest.js, hitbest444.js, sweep444.sh, occl.cjs, var.cjs, hit40*.js | logs/hitbest, hit444, hit444.txt, occl, var, hit40 |
| Reachability of empty hand / own cards on board (AI vs AI, 6000 games) | tools/reach.cjs | logs/reach-sim.txt |
| JOURNAL (MAJOR-6): own real-touch swipes, missing text, screenshots; PR tool repeats | tools/jsetup.js, jafter*.cjs, jshot.cjs, jh.js, jrep.sh | logs/jprobe*, jshot (montage), journal |
| PWA 72b6d06 → 47d8b92: PR tool + own stale-bytes probe (controls 217f764, 72f3afb) | tools/stale.cjs | logs/pwa-from-72b6d06.log, pwa-stale-*.json |

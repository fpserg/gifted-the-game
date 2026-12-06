# Secondary Inspector — PR #95 cycle 4 (UI-A, #94), HEAD `321481dfc7a581e84720bb90f1bd97e2752c1ac4`

Evidence-only orphan branch. Linux, 2 CPU, Node v22.23.5, Chrome for Testing 153.0.8010.12 headless; mobile + touch emulation (DPR 2),
`Emulation.setSafeAreaInsetsOverride` for safe areas, seeded Math.random. Trees by `git archive`: f07b0d2 (main), 988d540, 321481d (HEAD);
mutants 321481d-noguard / -ma / -mb (drag guards removed) built by the inspector in scratch copies only.

| Area | Files |
|---|---|
| MAJOR-3/2: hit + visual (pointer-events forced) occlusion, effective square, centre/corner taps, 1–4 per side × hidden/revealed × 13 sizes × RU/EN (208 configs); reproduction on 988d540 | `tools/major3.cjs`, `tools/sweep-m3.sh`, `major3/*` ; edge analysis `tools/edge.cjs` |
| Opponent faction name: 3 factions × empty/normal/dense(7 in hand) × none/choice/view × 10 sizes × RU/EN; pixel contrast | `tools/oppname.js`, `tools/namecontrast.js`, `name/*` |
| MAJOR-4: document scroll at 320×568 (RU, long rules; dense; safe-area top 20) | `tools/densescroll*.js`, `tools/densemin.js`, `tools/m4*.js`, `m4/*`, `sa/*` |
| Drag guard: real touch drags, list/board/lane ± view, mid-gesture, touchCancel, rotation, keyboard, selection carry-over; guard-removal mutants | `tools/drag*.cjs`, `tools/n5.cjs`, `tools/p2.cjs`, `tools/seltest.cjs`, `drag/*` |
| HOLD-1/2 repeat (real touch, 6 sizes × RU/EN), last option at 568×320 | `tools/hold*.js|cjs`, `tools/lastopt.cjs`, `hold/*` |
| Full B0-S APPROVED on HEAD (exit 0, 7/7) | `logs/b0s-approved.log` |
| CI run 47634454094 | `logs/*` |

# GIFTED repository agent instructions

## Sources of truth
- GitHub `main` and the current PR diff define code state.
- Read `README.md`, `docs/DEVELOPMENT_PROTOCOL.md`, `docs/WORK_HANDOFF.md`, `docs/gifted-brief.md`, and `docs/gifted-cards.md` before work affecting the game.
- Read `docs/LOCALIZATION_STANDARD.md` before work affecting user-visible text, screens, text-bearing assets or caching.
- Read applicable tests and workflow definitions before changing them. Treat user-provided task context as scope, not as proof of current repository state.

## Product constraints
- Preserve three factions, 36 cards, nine locations, six turns, approved rules, the Russian and English UI under `docs/LOCALIZATION_STANDARD.md` (Russian is the source language; every full user release ships both complete; the B0 baseline and the fixed Russian text base stay unchanged historical evidence, and approved text or behaviour changes follow the standard's separate procedure; no new languages without a separate decision), approved visual style, and iPhone/PWA usability.
- Do not change card costs, strength, effects, location rules, victory conditions, token economics, rewards, monetization, wallets, payments, or smart-contract behavior without an explicit Product Owner decision.
- Ordinary matches may play onto unrevealed locations; tutorial restrictions remain scenario-specific.
- No pay-to-win changes. Rewards paid in GIFTED come only from game revenue under approved decisions.

## Workflow
- Validate requested scope and acceptance criteria before editing; inspect the actual diff after editing.
- Use a separate feature branch and PR. Do not push directly to `main`.
- Report test commands and actual PASS/FAIL/NOT RUN results. Never describe V8 harness execution as a direct Node run or claim Safari testing without using Safari.
- Do not weaken tests by removing material assertions. When changing tests, explain retained and added coverage.
- Keep changes focused. Do not include unrelated edits or generated secrets.
- Infrastructure files (`.github/workflows/**`, `.github/CODEOWNERS`, `AGENTS.md`, and autonomy-policy docs) require Product Owner review and must never be auto-merged.
- A Builder cannot approve or merge its own work. Follow docs/ORCHESTRATOR_POLICY.md for independent inspection recorded against the current SHA, required checks, authorization and repository protections. Formal GitHub approval by a second account is not required under the Alpha policy.
- Inspector is a role, not a vendor or model: the Architect assigns one independent Inspector from the pool (docs/ORCHESTRATOR_POLICY.md, "Пул инспекторов", Issue #80). A Builder session or its continuation never inspects its own work, even on another model; a different model alone does not prove independence. Missing evidence is reported as BLOCKED / INSUFFICIENT EVIDENCE / NOT RUN, never replaced by self-assessment.
- Do not merge Level 1/2 work or make product decisions on behalf of the Architect/Product Owner.

## Report format
`Task / Branch / PR / Scope / Tests (actual results) / Independent review / Limitations / Risk level / Status`.
Use BLOCKED when a required tool, check, independent review, or product decision is unavailable.
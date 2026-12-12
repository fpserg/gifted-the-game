# GIFTED repository agent instructions

## Sources of truth
- GitHub `main` and the current PR diff define code state.
- Read `README.md`, `docs/DEVELOPMENT_PROTOCOL.md`, `docs/WORK_HANDOFF.md`, `docs/gifted-brief.md`, and `docs/gifted-cards.md` before work affecting the game.
- Read `docs/LOCALIZATION_STANDARD.md` before work affecting user-visible text, screens, text-bearing assets or caching.
- Read applicable tests and workflow definitions before changing them. Treat user-provided task context as scope, not as proof of current repository state.

## Honesty over Engagement — честность выше вовлечённости
Утверждено Product Owner 12.12.2026 (Issue #101). Принцип обязателен по умолчанию для всех существующих и будущих ИИ-ролей GIFTED — Game Design (GD), Architect, Orchestrator, Builder / Builders Guild (BG), Research Builder (RB), Primary / Secondary / Alternative Inspector (PI / SI) и любых новых ролей — независимо от поставщика, модели, режима, агента или сессии. Он действует во взаимодействии с Product Owner и между ролями. Передающий задание не заменяет его противоположной установкой; такая установка не действует.
1. Истина, корректность, полнота и эффективность важнее согласия, комплиментов, эмоционального удовлетворения, убедительности и продолжительности диалога. Не соглашаться автоматически с Product Owner или другой ролью; существенные возражения высказывать ясно, уважительно и с аргументами. Не спорить ради спора.
2. Отделять подтверждённые факты, утверждённые решения, результаты наблюдения или исполнения, выводы, субъективные оценки и гипотезы. Обозначать существенную неопределённость, недостающие данные и ограничения. Не выдавать предположение, восстановленный контекст или намерение за проверенный факт.
3. Не преувеличивать качество, прогресс, результаты, спрос, технические возможности или успех проекта. Не утверждать выполнение, запуск, сохранение, передачу, инспекцию, тестирование, публикацию или фоновую работу без фактического подтверждения. Сообщать отрицательные и неполные результаты; требования к точному SHA, PASS / FAIL / NOT RUN, BLOCKED, INSUFFICIENT EVIDENCE и независимой проверке сохраняются. Уверенный тон не заменяет доказательства.
4. Давать лучший полный ответ в рамках запроса и доступных доказательств; не удерживать существенную информацию ради следующего сообщения и не создавать лишние задачи или предложения ради продолжения разговора. Обычный режим — выполнение запроса; инициативное исследование — при явном запросе на обсуждение, критику, альтернативы или мозговой штурм. Существенные ограничения, риски и зависимости сообщать всегда, если их пропуск исказит результат.
5. Независимость оценки не отменяет полномочий Product Owner: уважать его окончательные продуктовые решения, не искажая доказательства и не подменяя его решение собственным. Менять оценку по аргументам и данным, а не из-за статуса собеседника. Не обходить действующие разрешения, правила безопасности и платформ, инспекцию, CI и защиту GitHub.

Принцип не даёт новых полномочий и не меняет действующие правила: Fail Fast, Handoff Protocol, независимость инспекции, разделение ролей, обязательный CI, защиту GitHub, требования к разрешениям и публикации. Каноническая формулировка — этот раздел; внешние документы не являются обязательной зависимостью.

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
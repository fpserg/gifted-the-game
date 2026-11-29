# GIFTED-004E, пакет B1 — изоляция обучения (Issue #48)

**База:** main `d19723f` (B0 принят). Эталон B0 и закреплённые суммы не менялись. Правила, баланс, ИИ, экономика, зависимости, CI и защищённая инфраструктура не менялись.

## Что изменено
Аудит, §3: связь `rules-state ↔ tutorial` и `reveal-match ↔ tutorial`, пакет B1 в §11.

- **Движок больше не обращается к сценарию урока.**
  - Ветки `gameMode==='tutorial' && Tutorial.*` в `place`, `unplace`, `startTurn`, `endTurn` и `finish` заменены вызовами необязательных хуков матча `matchHooks`.
  - `newGame(pf, scenario)` устанавливает `scenario.hooks`; обычный матч получает замороженный пустой `NO_MATCH_HOOKS`.
  - Сигнатура `newGame(pf,scenario=null)` сохранена — на неё опирается `simulate-balance.cjs`.

  | Хук | Где вызывается | Прежняя ветка |
  |---|---|---|
  | `beforePlace(o,c,l)` → bool | `place` | `Tutorial.beforePlace` |
  | `placed()` | `place`, сторона p | `Tutorial.placed` |
  | `canUnplace(c)` → bool | `unplace` | условие урока «только своя закрытая карта в подготовке» |
  | `undone()` | `unplace`, сторона p | `Tutorial.undone` |
  | `opponentTurn()` | `startTurn`, вместо ИИ | `Tutorial.turn(); Tutorial.opponent()` |
  | `endBlocked()` → bool | `endTurn` | `!Tutorial.canEnd()` и текст ошибки |
  | `afterReveal()` | `endTurn` после раскрытия | `Tutorial.afterReveal` |
  | `finish(winner, lanes)` | `finish` | `Tutorial.finish` |

- **Урок поставляет свои хуки.** `tutorial.js` определяет замороженный `TUTORIAL_HOOKS`; `Tutorial.start` передаёт его как `scenario.hooks`. Сценарий, тексты, DOM, обязательные действия, оба варианта инициативы, выбор целей и RNG не менялись.
- **`gameMode`** объявлен в `game.js` — в состоянии матча, рядом с `matchHooks`, а не в `tutorial.js`. Значения и места присваивания прежние.
- **UI-ветки урока** (`renderCoach`, меню, экран результата) и `mode` в наблюдении ИИ — это B2 и B4, они не тронуты.
- **Якорь мутанта 1 в `check-ai-mutations.cjs`** («фаза после планирования соперника») перенесён на новую строку `startTurn`. Смысл мутанта и ожидаемое сообщение те же, мутант по-прежнему обнаруживается.

## Новая проверка — `scripts/check-tutorial-isolation.cjs`
1. **Структура.** В действующем коде `newGame`, `place`, `unplace`, `startTurn`, `endTurn` и `finish` нет `Tutorial`, `tutorialState`, `tutorialScenario`, `TUTORIAL_HOOKS` и `gameMode===`. Проверка идёт без комментариев и строк. На коде main тест даёт FAIL: `place still references Tutorial`.
2. **Интерфейс:**
   - обычный матч идёт с `NO_MATCH_HOOKS`;
   - урок устанавливает ровно `TUTORIAL_HOOKS` с 8 хуками;
   - выход из урока и новый матч снова дают `NO_MATCH_HOOKS`.
3. **Контракт** — со шпионским сценарием:
   - каждый хук вызывается в своей точке с правильными аргументами;
   - ответы учитываются: отказ в выкладке, отказ в отмене, блок конца хода, урок после раскрытия, завершение;
   - без хуков ИИ планирует сам.

## Результаты (среда Builder: 2 CPU, Node 22; `game.js` `40069ee0c4e89e2e…`, `tutorial.js` `8a01086372beb8be…`)
Сначала быстрые проверки, затем полный набор.

| Проверка | Итог |
|---|---|
| `check-novice-contract` | PASS |
| Патчи `attest-lib` применяются (ровно одно совпадение) | PASS |
| `check-tutorial-isolation` | PASS; на коде main — FAIL |
| `check-first-battle`, `check-first-battle-ui`, `check-ui`, `check-menu-remediation`, `check-normal-regression` | PASS |
| **Полный шлюз B0** `behaviour-baseline --check` (утверждённый эталон `a659fc5e…`, файл `72273761…` не менялся) | **GATE PASS 6/6** (33 мин) |
| `check-behaviour-controls` на коде B1 | **PASS**: положительный контроль GATE PASS 6/6 в другом каталоге, 15/15 изменений обнаружены |
| `check-behaviour-gate-integrity` | 56/56 PASS |
| `check-behaviour-reproducibility` | PASS (2 worktree, разные пути, TZ, локали) |
| Обязательный CI локально: синтаксис, `check-menu-assets-smoke`, `check-first-battle`, `check-ui`, `check-menu-remediation`, `check-pwa-navigation-cache`, `check-ai-architecture 2923eaf`, `check-tactician`, `check-ai-mutations` 16/16, `check-simulate-balance` | PASS |
| `check-strategist`, `check-strategist-mutations` 25/25 | PASS |
| `check-ai-attestation` 1–7, мутации 14/14, диагностика, `check-attest-verify` 52/52 | PASS |
| `check-initiative-regression ba06a99`, `check-gadalka`, `check-gadalka-regression`, `check-initiative`, `check-medallion-assets`, `check-phone-page`, `check-tournament-checkpoint`, `check-inspector-browser --mode=local` | PASS |
| `attest-verify` данных 004D | NOT RUN: данные привязаны к SHA `game.js` `84644290…` и по построению отказывают на изменённом `game.js`. Они не менялись и проверяемы на main |
| Полный турнир | NOT RUN, не требуется: шлюз 6/6 |

**Найдено и исправлено до коммита.** Первая версия добавляла третий параметр `newGame(pf,scenario,hooks)`. `simulate-balance.cjs` закрепляет сигнатуру `newGame`, поэтому `check-simulate-balance` упал. Хуки перенесены в `scenario.hooks`, сигнатура сохранена, инструмент не менялся.

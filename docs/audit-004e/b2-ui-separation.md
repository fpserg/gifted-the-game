# GIFTED-004E, пакет B2 — отделение UI от движка матча (Issue #48)

**База:** main `78f19b8` (B1 принят). Эталон B0 и его закреплённые суммы не менялись. Правила, баланс, алгоритмы ИИ, RNG, экономика, зависимости, CI и защищённая инфраструктура тоже не менялись. Редизайна UI нет.

## Что изменено
Аудит, §3: связи `rules-state ↔ ui-render`, `reveal-match ↔ ui-render/overlay`, `astro-choice ↔ ui-render`, пакет B2 в §11.

- **Движок больше не рисует, не открывает диалоги и не ждёт кликов сам.** Он сообщает о событиях через порт `matchView`:
  - в браузере (`HAS_DOM`) UI устанавливает `UI_VIEW`;
  - без DOM остаётся замороженный `NO_MATCH_VIEW`, который ничего не показывает. Это Node, песочницы ИИ, симуляции и турниры.

  | Метод порта | Где вызывается | Что было раньше |
  |---|---|---|
  | `changed()` | `startTurn`, `endTurn` (блок конца хода, начало раскрытия, каждая раскрытая карта, эффекты конца хода), `finish` | прямой `render()` |
  | `result({w,lanes,res}, session, version)` | `finish`, обычный матч | блок `if(!HAS_DOM)return; setTimeout(()=>openOv(…),700)` внутри `finish` |
  | `chooseCard(kind,title,cards,optional)` → Promise | `chooseAstroCard`, сторона p | установка `astroChoice` и `render()` внутри движка |
  | `chooseLane(title,lanes,optional)` → Promise | `chooseAstroLane`, сторона p | то же |

  Если метода выбора у порта нет, решение за сторону p принимает `aiChoose` — ровно как раньше без DOM.
- **Реализация для браузера** вынесена в раздел «ПОРТ ОТОБРАЖЕНИЯ (UI)» перед `render()`. В нём `astroChoice`, `finishAstroChoice`, `astroChoiceHtml`, `escapeHtml`, `showMatchResult` и `UI_VIEW`.
  - Код этих функций перенесён без изменений. Те же тексты, разметка, задержка 700 мс и проверки устаревшего результата (`session`, `resultViewVersion`, `gameMode`).
  - Порядок эффектов, обязательные выборы, отмена, раскрытие, результат, DOM и тексты не менялись.
- **Почему `G.sel`, `G.info`, `G.busy` остаются в `G`.** Они входят в снимки состояния компонентов `rules`, `tutorial` и `ui` эталона B0. Если вынести их, суммы эталона изменятся, а это запрещено.
- **Замечание B1 устранено.** Новая функция `leaveMatch()` (в `game.js`) выполняет `G=null; gameMode='normal'; matchHooks=NO_MATCH_HOOKS`. Её вызывают все три выхода из матча:
  - `Tutorial.menu()`, то есть выход из урока;
  - «Главное меню» в меню матча (`confirmGameHome`);
  - «Главное меню» на экране результата.
- **`check-initiative.cjs`** (расширенная проверка, не в CI). Сценарий 4 подглядывал за состояниями раскрытия, подменяя `render` в Node. Теперь движок сообщает о них через порт, и шпион установлен как `matchView.changed`. Утверждения и смысл проверки прежние. На main новый шпион не вызывается, это ожидаемо: порта там нет.

## Новые проверки
### `scripts/check-ui-boundary.cjs` (Node, без зависимостей)
1. **Структура.** В 19 функциях движка нет UI-токенов: `render(`, `openOv`, `closeOv`, `$(`, `document`, `heroPick`, `splashScreen`, `renderCoach`, `setTimeout`, `astroChoice`, `HAS_DOM`, `showMatchResult`, `UI_VIEW`. Проверяется код без комментариев и строк. Функции: `newGame`, `place`, `unplace`, `startTurn`, `endTurn`, `finish`, `matchOutcome`, `chooseAstroCard`, `chooseAstroLane`, `revealCard`, `resolveAstroCard`, `endOfTurnEffects`, `sandboxReveal`, `runAiSandbox`, `leaveMatch`, `aiPlan`, `aiContext`, `observe`, `aiChoose`. На main тест даёт FAIL: `engine function startTurn references render(`.
2. **Порты.** Без DOM стоит `NO_MATCH_VIEW` (только `changed`). С DOM стоит `UI_VIEW` с `changed`, `chooseCard`, `chooseLane`, `result`.
3. **Контракт со шпионским портом** на сидах 3/11/29/57 с Астроманткой:
   - выборы стороны p уходят в порт, без методов выбора срабатывает `aiChoose`;
   - `result` вызывается один раз с итогом;
   - блок конца хода сообщает `changed`.
4. **Симуляции без побочных эффектов UI.** `runAiSandbox` для пар T/S, S/T, S/N при установленном браузерном порте не делает ни одного вызова UI.
5. **Скрытая информация.** В фазе подготовки в видимом DOM нет ни карт руки соперника, ни его закрытых карт. Исключены скрытые элементы, публичные заголовки героев `eWho`/`pWho` и названия фракций.
6. **Жизненный цикл.** Проверяется состояние `{G, gameMode, matchHooks}` после каждого перехода:
   - старт урока, ходы, выход из урока, меню;
   - обычный матч и выход из него через меню;
   - повтор урока и «домой»;
   - «Главное меню» с экрана результата.

### `docs/audit-004e/b2-browser-smoke.cjs` (реальный headless Chrome, не в CI)
- Открывает `index.html` через file://.
- Играет за сторону p только кликами по DOM: карта руки → подсвеченная локация, «Завершить ход», выборы Астромантки по подсвеченным картам, локациям и вариантам.
- Проверяет:
  - `matchView===UI_VIEW`;
  - диалог результата, выход в меню с результата и из меню матча;
  - хуки урока при старте и их сброс при выходе;
  - отсутствие скрытых карт соперника в тексте страницы на каждом ходу;
  - отсутствие ошибок страницы.

## Результаты
Среда Builder: 2 CPU, Node 22, Chrome 153 headless. `game.js` `5f85e405918eb3ea…`, `tutorial.js` `a8e9808023ba656d…`.

| Проверка | Результат |
|---|---|
| Полный шлюз B0 (`--check`, 6/6) | **GATE PASS**, combined `a659fc5e…`; novice `223aa4d1`, rules `ab025e6a`, tutorial `657dd943`, ui `fd611c27`, ai `1143d136`, balance `95983fc4`; 36 мин 37 с |
| Целостность шлюза | 56 PASS, 0 FAIL |
| Поведенческие контроли | 15/15 изменений обнаружены; полный положительный контроль GATE PASS 6/6 (копия в другом каталоге); 44 мин 51 с |
| Воспроизводимость (2 worktree, разные пути, TZ, локали) | PASS, 8 мин |
| Контракт Новичка | PASS |
| `check-ui-boundary` | PASS (на main — FAIL) |
| `check-tutorial-isolation` | PASS |
| Обязательный CI: node --check ×3, menu-assets-smoke, first-battle, ui, menu-remediation, pwa-navigation-cache, ai-architecture 2923eaf, tactician, ai-mutations 16/16, simulate-balance | все PASS |
| Расширенные: strategist, strategist-mutations 25/25, ai-attestation, ai-attestation-mutations 14/14, ai-attestation-diagnostics, attest-verify 52/52, initiative-regression ba06a99, gadalka, gadalka-regression 90/90, initiative, normal-regression 90/90, first-battle-ui, medallion-assets, phone-page, tournament-checkpoint | все PASS |
| `check-inspector-browser --mode=local` | PASS, 32 случая |
| `b2-browser-smoke` (headless Chrome) | PASS: 9 матчей кликами, 11 выборов, 54 проверки скрытой информации, жизненный цикл урока, 0 ошибок страницы |
| Повторная проверка данных 004D (`attest-verify` по турнирам) | NOT RUN — данные привязаны к прежнему `game.js` |

## Ограничения
- Браузерная проверка сделана в headless Chrome через file://.
  - Service worker и сеть не задействованы.
  - Реальное устройство и Telegram WebView не проверялись.
  - Жесты перетаскивания не проверялись; клики проверены.
- Порт `matchView` — глобальная переменная, как и `matchHooks` из B1. Модульная изоляция относится к B3–B4.
- `G.sel`, `G.info`, `G.busy` остаются в `G`, иначе нарушается эталон B0.

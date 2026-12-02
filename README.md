# Повторная инспекция PR #90 (UI-P0, #89) — доказательства Secondary Inspector

- **Проверяемый HEAD:** `6f6f6d82460f161e81455c6873bdfae1c891ffa9`. Предыдущий проверенный HEAD — `4180750`; `UI_HIST` — `81e3413`.
- **Что это за ветка:** отдельная, без истории и без кода игры. Хранит только доказательства. Её нельзя сливать, она не меняет PR #90.
- **Среда:** Google Chrome for Testing 153.0.8010.12 headless (`/usr/bin/google-chrome` → `/opt/pw-browsers/chromium`), Linux, 2 CPU, Node v22.23.5. Матрица запускалась без переменных прокси.

## Состав

**`results/matrix/` — матрица на HEAD и эталон:**
- прогон матрицы на HEAD и вывод oracle;
- независимо перезаписанный эталон `UI_HIST` и логи записи: обычная среда и TZ=Pacific/Auckland с локалью de_DE;
- SHA-256: моя запись, вторая запись и закреплённый файл совпадают.

**`results/builder-controls/` — `--controls` и `--launch-controls` Builder в моей среде:**
- `--launch-controls` при параллельных прогонах — FAIL 2/6: глобальный поиск оставшихся процессов;
- `--launch-controls` в одиночку — PASS 6/6.

**`results/own-controls/` — собственные контроли.** В первом проходе O9 и O10 дали NOT RUN: их процессы Chrome убил параллельный `--launch-controls`. Повтор лежит в `summary-rerun-O9-O10.md`.

**`results/launch/` — собственные сценарии сбоя Chrome:** убит посреди прогона, SIGSTOP, мусор в DevTools-канале, убиты рендереры.

**`results/transfer/` — быстрые подтверждения переносимых проверок:** UI-C L1, реестр, целостность B0-S и B0, `--dual`.

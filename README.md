# Инспекция PR #84 (L1b) — доказательства Secondary Inspector

- **Проверяемый HEAD:** `0c776969a1deeb6ce59167ddb855f97b6d570688`.
- **Сравнения:** прежний дефектный HEAD `01d3d099d3579069e4d6f28382bf60c3b796f392`, L1a/main `ec3b9ba6c6659f66a4ceca57eb3f59d6578047b9`.
- **Что это за ветка:** отдельная, без истории и без кода игры. Хранит только доказательства инспекции. Её нельзя сливать, она не меняет PR #84.
- **Среда:**
  - Google Chrome for Testing 153.0.8010.12 headless, Linux, 2 CPU, Node v22.23.5;
  - деревья коммитов получены через `git archive`;
  - сборки раздавались только локально (`127.0.0.1`), другие хосты браузеру недоступны.
- **Ограничения среды:** это Blink, не WebKit. Шрифты заменены: Georgia → Gelasio (метрически совместим), system-ui → Inter.

## Состав

**Инструменты (`tools/`):**
- `generations.cjs` — независимая проба смешанных поколений. Поколение каждого показанного слоя медальона определяется по SHA-256 байтов, которые страница реально получила (`Page.getResourceContent`), а не по пикселям.
  - Сервер ведёт себя как GitHub Pages: `max-age=600` и ETag; HTTP-кэш и service worker настоящие, офлайн — остановка сервера.
  - Сценарии: `cold`, `http`, `upgrade`, `newoff`, `oldpage`, `noart`, `old`.
- `mutations.sh` — 8 собственных мутаций копий точного HEAD. Каждая прогоняется через браузерную проверку Builder (`--new-dir`), пробу инспектора и статические проверки.
- `mobile84.cjs` — мобильный харнесс:
  - размеры 390×844, 360×740, 320×568 и 844×390 (альбомная); RU и EN; touch-нажатия с проверкой hit-test; seed `Math.random`;
  - аудит экранов;
  - замер медальонов: геометрия, вписывание, hit target и контраст по пикселям. Маска глифов — надпись чистым пурпурным цветом; фон — надпись прозрачной без тени, тёмная подложка сохраняется.

**Результаты (`results/`):**
- прогоны и выводы проверок Builder;
- B0: шлюз, контроли, воспроизводимость;
- быстрые проверки;
- поколения на HEAD и на `01d3d09`;
- мутации;
- мобильные проходы PR и main;
- геометрия и контраст медальонов;
- PWA и обновление L1a → L1b.

**Изображения:**
- `shots/generations/` — поколения;
- `shots/walk/` — 280 экранов при 1 px на CSS px;
- `shots/medallions/` — медальоны: подпись, фон, маска;
- `sheets/` — обзорные листы, сравнение `01d3d09` и HEAD, крупный план медальонов.

## Команды
```
node scripts/check-medallion-upgrade-browser.cjs [--preflight-only|--controls|--launch-controls|--new=01d3d09…]   # в checkout HEAD
node tools/generations.cjs --new=<tree 0c77696|01d3d09> --old=<tree ec3b9ba> --out=gen --tag=…
bash tools/mutations.sh
node tools/mobile84.cjs --root=<tree> --out=… --only=walk --seed=20261201 [--vps=…] [--langs=ru]
node tools/mobile84.cjs --root=<tree> --out=… --only=medal|pwa
node tools/mobile84.cjs --root=<tree 0c77696> --base=<tree ec3b9ba> --out=… --only=upgrade
node scripts/behaviour-baseline.cjs --check=docs/refactor-baseline/behaviour-baseline.json
node scripts/check-behaviour-controls.cjs
node scripts/check-behaviour-reproducibility.cjs
```

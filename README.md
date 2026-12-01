# Мобильная приёмка PR #83 (L1a RU/EN) — доказательства Secondary Inspector

- **Проверяемый HEAD:** `c92082adccbf5f0beb1de0ffde9ab3d59f0ab0cd`. Сравнение с историческим RU: main `7934730eef32777f11c5a6008b7ab80338d0ad3b`.
- **Что это за ветка:** отдельная, без истории и без кода игры. Хранит только доказательства инспекции. Её нельзя сливать, она не меняет PR #83.
- **Среда:**
  - Google Chrome for Testing 153.0.8010.12, headless, renderer-sandbox включён, Linux, Node v22.23.5.
  - Эмуляция мобильного устройства по CDP: viewport 390×844 и 360×740 CSS px, mobile, touch, UA iPhone, `navigator.languages` и locale через `Emulation`. Нажатия — реальные touch-события в центр элемента с проверкой hit-test.
  - Checkout PR раздаётся только для чтения по `http://127.0.0.1` (защищённый контекст для service worker). Все остальные хосты в браузере не разрешаются.
- **Шрифты среды:** Georgia → Gelasio (метрически совместим), `system-ui` → Inter. Это не WebKit/Safari.
- **Скриншоты** сняты с DSF 2 и сохранены в JPEG с масштабом 0,75: 1,5 px на CSS px.

## Состав
- `tools/mobile.cjs`:
  - харнесс с режимами `lang`, `walk`, `pwa`, `upgrade`, `lessonerr`;
  - аудит каждого экрана: горизонтальное переполнение, элементы за краем, обрезанный текст (overflow/ellipsis/line-clamp), кириллица в EN, латиница в RU, `{param}`/`undefined`/`NaN`, безымянные интерактивные элементы (AX-дерево), шрифт < 10 px, цели < 24 px, контраст на сплошном фоне, `html lang`, видимость и доступность «Завершить ход».
- `tools/cmp.py` — попиксельное сравнение RU PR ↔ RU main и сравнение раскладки EN ↔ RU при одинаковом seed `Math.random`.
- `results/*.json` — сырые результаты.
- `results/compare-ru-main-and-en-ru.txt` — вывод сравнения.
- `shots/` — 158 скриншотов.
- `sheets/` — обзорные листы ключевых экранов.

## Команды
```
node tools/mobile.cjs --root=<PR checkout> --out=run1 --only=lang
node tools/mobile.cjs --root=<PR checkout> --out=run2 --only=walk                    # без seed
node tools/mobile.cjs --root=<PR checkout> --out=run3pr --only=walk --seed=20261201  # RU и EN
node tools/mobile.cjs --root=<main 7934730> --out=run3main --only=walk --seed=20261201 --langs=ru   # дважды, оценка шума анимаций
node tools/mobile.cjs --root=<PR checkout> --out=run4pwa --only=pwa
node tools/mobile.cjs --root=<PR checkout> --base=<main 7934730> --out=run5up --only=upgrade
node tools/mobile.cjs --root=<PR checkout> --out=run6err --only=lessonerr
python3 tools/cmp.py
```

Именование скриншотов:
- `<viewport>-<lang>-NN-<экран>` — проход по экранам;
- `<viewport>-lang-*` — выбор и сохранение языка;
- `390x844-pwa-*` — PWA;
- `*-lesson-error-play` — сообщение урока о неверном ходе;
- `unseeded-*` — проход без seed.

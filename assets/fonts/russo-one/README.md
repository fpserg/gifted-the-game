# Russo One — локальный шрифт (UI-A, #94)

Утверждённая display-гарнитура Game of Gifts (Typography v1.0, #53 7335629473 / 7335664237).

| Файл | SHA-256 |
|---|---|
| `RussoOne-Regular.ttf` | `bc0abcc660bd8b7ad3000ecb2898a27c58a29a50f7ec81652fa12e75148d09df` |
| `OFL.txt` | `3ac1301549523d9861fedca12871f24e575fbd26d520632fc00ba849b471d275` |
| `FONTLOG.txt` | `9e60016bc61e7679a47f7341664c59e43039bc58c9bf402a867c601e8659bcb9` |
| `METADATA.pb` | `5a78f574cb664eae7b85a87402a2d73739a89ce383eb21dc8512444e3fb51a57` |

**Источник.** Репозиторий Google Fonts `https://github.com/google/fonts`, каталог `ofl/russoone`, снимок `main` на коммите `aa448b581af6e0d43fbb8781a50a6fd8e2cf075e` (04.12.2026). Upstream проекта: `https://github.com/googlefonts/russoone`, коммит `c3624ce1f3553320cc4383eedb77ae4812b7533a` (по `METADATA.pb`).

**Лицензия.** SIL Open Font License 1.1, текст — `OFL.txt` рядом. Copyright (c) 2011-2012, Jovanny Lemonad (jovanny.ru), with Reserved Font Name "Russo". Автор: Jovanny Lemonad.

**Без изменений.** Файл шрифта распространяется побайтно в исходном виде. Конвертация в WOFF2, сабсеттинг и иные модификации не делались. Поэтому вопрос переименования из-за Reserved Font Name не возникает. Шрифт не продаётся отдельно (OFL §1); уведомление об авторских правах и лицензия лежат рядом (OFL §2).

**Глифы (проверено fontTools по `cmap`).** 410 кодовых точек. Есть полный русский алфавит А–я, Ё, ё, печатный ASCII U+0020–U+007E, а также «», —, –, …, №, ’, “, ”, •, ×, ·. Нет знака минуса U+2212 «−». Для него и для будущих письменностей без глифов браузер берёт символ из следующего шрифта в стеке `--gg-font-display` (функциональный системный шрифт).

**Подключение.** `@font-face` в `styles.css`, адрес с версией `?v=ui-a-1`, `font-display: swap`. Предзагрузка в офлайн-оболочку PWA выполняется service worker (`APP_SHELL`). Сетевых запросов к Google Fonts нет.

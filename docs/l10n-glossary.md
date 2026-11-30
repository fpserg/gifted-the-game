# Глоссарий RU → EN (#77, L1a)

Единые термины для `locales/en.js` и будущих языков. Русский — исходный язык. Он остаётся в `game.js` и `tutorial.js` рядом со стабильными id и ключами.

## Правила и интерфейс

| RU | EN | Примечание |
|---|---|---|
| сила | Power | с заглавной буквы как игровой термин: «+1 Power» |
| энергия | Energy | «Energy 3/4», «costs 1 more Energy» |
| стоимость | cost | «Cards costing 1–2» |
| локация | location | |
| ход | turn | «Turn 3/6», «next turn», «final turn» |
| раскрытие; «При раскрытии:» | reveal; «On Reveal:» | |
| «Постоянно:» | «Ongoing:» | |
| «В конце хода:» / «В конце каждого хода:» | «End of turn:» / «At the end of each turn:» | |
| артефакт | artifact | тег в библиотеке — «artifact»; в тексте карты — «Artifact.» |
| герой | hero | тег — «hero»; в тексте карты — «Hero.» |
| Классовая карта / Темповая карта | Class card / Tempo card | |
| соперник | opponent | |
| враг, вражеский | enemy | |
| рука, колода, сброс | hand, deck, discard | |
| взять карту / добрать | draw a card | |
| уничтожить | destroy | |
| бонусы | bonuses | |
| удача (50%) | luck (50%) | |
| правило локации | location rule | |
| Неизведанная земля | Uncharted land | закрытая локация |
| Обучение «Первая битва» | “First Battle” tutorial | |
| Ничья / Победа / Поражение | Draw / Victory / Defeat | |

## Герои и ИИ

| id | RU | EN |
|---|---|---|
| eng | Инженер | Engineer |
| ast | Астромантка | Astromancer |
| kee | Хранитель | Keeper |
| novice | Новичок | Novice |
| tactician | Тактик | Tactician |
| strategist | Стратег | Strategist |

Стили на выборе героя: СОЗИДАНИЕ → CREATION, ЗВЁЗДНАЯ МАГИЯ → STAR MAGIC, ТЕНЕВОЙ КОНТРОЛЬ → SHADOW CONTROL.

## Карты

| id | RU | EN | id | RU | EN | id | RU | EN |
|---|---|---|---|---|---|---|---|---|
| e1 | Подарочный ящик | Gift Box | a1 | Звёздная пыль | Stardust | k1 | Карманник | Pickpocket |
| e2 | Заводной жук | Clockwork Beetle | a2 | Чёрный кот | Black Cat | k2 | Тень | Shadow |
| e3 | Песочные часы | Hourglass | a3 | Гадалка | Fortune Teller | k3 | Шпион | Spy |
| e4 | Механик | Mechanic | a4 | Комета | Comet | k4 | Ворон | Raven |
| e5 | Золотая утка | Golden Duck | a5 | Лунная сова | Moon Owl | k5 | Маска | Mask |
| e6 | Кузнец | Blacksmith | a6 | Астролябия | Astrolabe | k6 | Капкан | Trap |
| e7 | Дирижабль | Airship | a7 | Галактика | Galaxy | k7 | Палач | Executioner |
| e8 | Хрустальный купол | Crystal Dome | a8 | Звездопад | Starfall | k8 | Похититель | Thief |
| e9 | Огненная роза | Fire Rose | a9 | Колесо судьбы | Wheel of Fortune | k9 | Тюремщик | Jailer |
| e10 | Инженер | Engineer | a10 | Астромантка | Astromancer | k10 | Хранитель | Keeper |
| e11 | Дерево-остров | Island Tree | a11 | Туманность | Nebula | k11 | Чёрный рынок | Black Market |
| e12 | Великая машина | Great Machine | a12 | Сверхновая | Supernova | k12 | Страж бездны | Abyss Warden |

## Локации

| id | RU | EN |
|---|---|---|
| forge | Кузня | Forge |
| waste | Пустошь | Wasteland |
| library | Библиотека | Library |
| tower | Башня | Tower |
| well | Колодец удачи | Well of Luck |
| fog | Туманный рынок | Fog Market |
| treasury | Сокровищница | Treasury |
| arena | Кривая арена | Crooked Arena |
| observatory | Обсерватория | Observatory |

## Оформление

- Кавычки: в RU — «ёлочки», в EN — типографские “…” (не `"`, чтобы не ломать HTML-атрибуты); апостроф — ’.
- Минус в эффектах — знак U+2212 «−», как в RU; диапазон — «1–2» с en dash.
- Числа эффектов в EN совпадают с RU и с правилами в `game.js`; проверка — `scripts/check-localization.cjs`.
- Бренд Game of Gifts не переводится.
- Множественное число в EN — категории `one`/`other` (`Intl.PluralRules`); новый язык задаёт свои категории.

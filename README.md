# WetFinger

Сравнение прогнозов ветра и температуры для кайт-спотов по всему миру. Интерфейс на русском и английском языках.

## Открыть последнюю сборку / Latest build

| Платформа | Рабочая ссылка | Установка |
|---|---|---|
| Android | [WetFinger для Android](https://michaelblack17.github.io/WetFinger/) | Chrome → меню → «Добавить на главный экран» → «Установить» |
| iOS / iPadOS | [WetFinger для iPhone и iPad](https://michaelblack17.github.io/WetFinger/) | Safari → «Поделиться» → «На экран Домой» → открыть как веб-приложение |
| Windows, macOS, Linux | [WetFinger Web](https://michaelblack17.github.io/WetFinger/) | Открыть в браузере |

Все платформы используют одну PWA из ветки gh-pages. APK и IPA не требуются. Кандидат в релиз **1.0.0-rc.1** прошёл браузерные проверки. Установка на физических телефонах ещё не подтверждена.

[Android instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en) · [iPhone instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

## Как пользоваться

1. Коснитесь карты или введите координаты. Можно начать с Дахаба или Плещеева озера. Присвойте споту имя, откройте прогноз и нажмите звезду для сохранения.
2. Выберите местный день и час на полосе, графике или в таблице. Числа рядом с названием модели соответствуют выбранному часу. Стрелки на карте показывают, куда дует ветер. Раскройте карту, чтобы увидеть направление «откуда» в градусах. Касание строки выделяет одну модель.
3. В настройках переключите RU/EN, м/с, км/ч или узлы. Для озера используйте ближайшую ячейку. Морская ячейка может находиться далеко от берега.
4. Зелёный сегмент означает разброс скорости до 1 м/с, жёлтый — свыше 1 до 2 м/с, красный — свыше 2 м/с. Серый означает недостаточно данных. Это сравнение моделей, не оценка безопасности выхода на воду.

| Таблица | Графики | Карта |
|---|---|---|
| ![Таблица](docs/live/dahab-nearest.png) | ![Графики](docs/live/chart.png) | ![Карта](docs/live/map.png) |

## Источники и приватность

[Open-Meteo](https://open-meteo.com/) предоставляет данные ECMWF IFS, GFS Global и ICON Global по [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Приложение сопоставляет почасовые ряды, пересчитывает единицы и вычисляет разброс. Использование бесплатного API ограничено [некоммерческими проектами](https://open-meteo.com/en/terms). Карта © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Координаты получает Open-Meteo, область карты — OpenStreetMap. Имена спотов, избранное и снимки данных хранятся на устройстве. После успешной загрузки и активации service worker доступен сохранённый прогноз без сети. Карта требует сети. Очистка данных сайта удалит локальные записи.

## Разработка

Node.js 24.24.0, pnpm 11.25.0, React 19.3.1, TypeScript 5.9.3, Vite 8.4.4.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm smoke
pnpm smoke --live
pnpm exec playwright-core install webkit
pnpm smoke --webkit
node tests/update.mjs
pnpm dev
```

Команды smoke по умолчанию используют Microsoft Edge. Проверка --live перезаписывает примеры и снимки. Для проверки опубликованной версии задайте WET_URL равным адресу веб-приложения.

[Спецификация](openspec/changes/add-wetfinger-v1/proposal.md) · [План](openspec/changes/add-wetfinger-v1/tasks.md) · [Архитектура](memory-bank/ADR-001-stack.md) · [Макет C](design/screens/home-navy-v1.png) · [Прогнозы](docs/forecast.md) · [Приёмка и выпуск](docs/release.md)

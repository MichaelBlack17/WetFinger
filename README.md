[![WetFinger — прогноз ветра для кайтсерфинга](docs/banner.svg)](https://michaelblack17.github.io/WetFinger/)

<p align="center">
  <strong>Сравните прогнозы ветра и температуры на любимом кайт-споте.</strong><br>
  ECMWF IFS · GFS Global · ICON Global<br><br>
  <a href="https://michaelblack17.github.io/WetFinger/"><strong>Открыть WetFinger ↗</strong></a>
  &nbsp; · &nbsp; <a href="#install">Установка</a>
  &nbsp; · &nbsp; <a href="docs/release.md">Версия 1.0.0-rc.2</a>
</p>

<p align="center">
  <a href="docs/live/dahab-nearest.png"><img src="docs/live/dahab-nearest.png" width="31%" alt="Почасовая таблица для Дахаба"></a>
  <a href="docs/live/chart.png"><img src="docs/live/chart.png" width="31%" alt="Графики скорости ветра и температуры"></a>
  <a href="docs/live/map.png"><img src="docs/live/map.png" width="31%" alt="Направление ветра по трём моделям"></a>
</p>

## Как выбрать время для катания

**Найдите спот.** Нажмите на текущий спот, чтобы открыть карту. На первом запуске она откроется сразу.

- Нажмите **«Моё местоположение»** и разрешите браузеру однократно определить точку. Устройство может использовать GPS, Wi-Fi или другие источники.
- Введите название места и нажмите на лупу. Выберите подходящий регион из списка. Если пляж не найден, попробуйте ближайший населённый пункт.
- Вставьте координаты широты и долготы, например `28.476, 34.506` или `28,476; 34,506`.
- Вставьте полную ссылку Яндекс Карт или Google Maps с координатами метки. Если в ссылке указан только центр карты, уточните точку вручную. Для короткой ссылки откройте её и скопируйте координаты или полный адрес с меткой.

Проверьте точку на карте и нажмите **«Открыть прогноз»**. Звезда добавит спот в избранное. Для озера выберите ближайшую ячейку. На побережье можно сравнить её с морской, которая иногда находится далеко от берега.

**Сравните прогнозы на семь дней.** Откройте нужную дату по местному времени спота. На графике видно, когда ветер усиливается, а в таблице — сколько прогнозирует каждая модель по часам. Коснитесь часа и раскройте карту. Стрелки показывают, куда дует ветер, а градусы в сводке — откуда. Нажмите на модель, чтобы выделить её стрелку.

**Проверьте согласованность.** Полоса над графиком показывает разницу между самой высокой и самой низкой оценкой скорости ветра для каждого часа.

| 🟢 До 1 м/с | 🟡 Свыше 1 до 2 м/с | 🔴 Свыше 2 м/с | ⚪ Мало данных |
|:---:|:---:|:---:|:---:|
| Близкие прогнозы | Умеренный разброс | Большой разброс | Меньше двух моделей |

> Цвет показывает, насколько близки прогнозы. Даже при сильном ветре полоса может быть зелёной. Совпадение моделей не гарантирует безопасность выхода на воду.

<a id="install"></a>

## Установка · Install

WetFinger работает в браузере без регистрации. Все ссылки открывают одну актуальную веб-сборку. В настройках можно выбрать **русский или английский** и скорость в **м/с, км/ч или узлах**.

| Платформа | Как открыть или установить |
|---|---|
| [**Android ↗**](https://michaelblack17.github.io/WetFinger/) | Chrome → Меню → «Добавить на главный экран» → «Установить» |
| [**iPhone и iPad ↗**](https://michaelblack17.github.io/WetFinger/) | Safari → «Поделиться» → «На экран Домой» → открыть как веб-приложение |
| [**Windows, macOS, Linux ↗**](https://michaelblack17.github.io/WetFinger/) | Откройте в браузере |

[Android instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en) · [iPhone instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

**Перед поездкой** откройте нужный спот при наличии сети. Сохранённый прогноз останется доступен без интернета. Для загрузки карты и свежих данных потребуется связь.

Версия **1.0.0-rc.2** прошла проверки в Edge и WebKit. Установка на физических телефонах пока не подтверждена.

<details><summary><strong>Источники прогнозов и приватность</strong></summary>


[Open-Meteo](https://open-meteo.com/) предоставляет данные ECMWF IFS, GFS Global и ICON Global по [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Приложение сопоставляет почасовые ряды, пересчитывает единицы и вычисляет разброс. Использование бесплатного API ограничено [некоммерческими проектами](https://open-meteo.com/en/terms). Карта © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Запрос названия отправляется в [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) (данные [GeoNames](https://www.geonames.org/)). Координаты и ссылки карт разбираются на устройстве. Область карты получает OpenStreetMap, координаты для прогноза — Open-Meteo. Имена спотов, избранное и снимки данных хранятся на устройстве. После успешной загрузки и активации service worker доступен сохранённый прогноз без сети. Карта требует сети. Очистка данных сайта удалит локальные записи.

</details>

<details><summary><strong>Локальная сборка и тестирование</strong></summary>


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
node tests/picker.mjs
node tests/picker.mjs --webkit
node tests/update.mjs
pnpm dev
```

Команды `smoke` по умолчанию используют Microsoft Edge. Проверка `--live` перезаписывает примеры и снимки. Для проверки опубликованной версии задайте `WET_URL` равным адресу веб-приложения.

</details>

## Документация

[Спецификация](openspec/changes/add-wetfinger-v1/proposal.md) · [План](openspec/changes/add-wetfinger-v1/tasks.md) · [Архитектура](memory-bank/ADR-001-stack.md) · [Макет C](design/screens/home-navy-v1.png) · [Прогнозы](docs/forecast.md) · [Приёмка и выпуск](docs/release.md)

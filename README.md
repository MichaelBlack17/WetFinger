# WetFinger

Приложение для сравнения прогнозов на кайт-споте. Русский и английский интерфейсы.

## Открыть последнюю сборку / Latest build

| ОС | Веб-приложение | Браузер |
|---|---|---|
| Android | [WetFinger для Android](https://michaelblack17.github.io/WetFinger/) | Chrome |
| iOS / iPadOS | [WetFinger для iPhone и iPad](https://michaelblack17.github.io/WetFinger/) | Safari |
| Windows, macOS, Linux | [WetFinger Web](https://michaelblack17.github.io/WetFinger/) | Современный браузер |

Один адрес для всех платформ. Предварительная версия 0.1.0 проверяет три модели в двух точках. Отдельных APK и IPA нет.

[План разработки](openspec/changes/add-wetfinger-v1/tasks.md) · [Проверка источника](docs/forecast.md)

- [Концепция и варианты](openspec/exploration/concept.md)
- [Текущий контекст](memory-bank/activeContext.md)
- [История решений](memory-bank/progress.md)

- [Утверждённый технологический стек](memory-bank/ADR-001-stack.md)
- [Варианты главного экрана](design/screens/home-v1.png)
- [Суточный экран с переключателем и картой](design/screens/home-v2.png)
- [Тема C — таблица, график и раскрытая карта](design/screens/home-navy-v1.png)

## Локальная разработка

Проверенное окружение — Node.js 24.24.0, pnpm 11.25.0, React 19.3.1, TypeScript 5.9.3 и Vite 8.4.4.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm smoke
pnpm dev
```

Браузерная проверка требует Microsoft Edge. Команда `pnpm smoke --live` после сборки обращается к Open-Meteo и обновляет примеры в docs/samples.json.

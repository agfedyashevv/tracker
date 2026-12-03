# tb — трекер проектов, задач и финансов

Веб-приложение для команды 5–10 человек: заказчики → проекты → этапы → задачи → подзадачи,
платежи по этапам, файлы, уведомления и права доступа.
## Стек

- Next.js 15 (App Router, TypeScript, React 19)
- PostgreSQL 16 в Docker Compose, Prisma ORM
- Сессии в cookie + bcrypt-хеши паролей

## Запуск

```bash
# 1. База (Docker должен быть запущен)
npm run db:up

# 2. Зависимости (если ещё не ставились)
npm install

# 3. Таблицы и демо-данные
npm run db:migrate   # применить миграции (после первой — ввод: да)
npm run db:seed      # демо-данные: команда, проекты, задачи, платежи

# 4. Приложение
npm run dev          # http://localhost:3000
```

## Команды

| Команда | Что делает |
|---|---|
| `npm run db:up` / `db:down` | Поднять/остановить PostgreSQL |
| `npm run db:migrate` | Создать/применить миграции Prisma |
| `npm run db:seed` | Залить демо-данные (сброс текущих!) |
| `npm run db:reset` | Сбросить базу и залить сид заново |
| `npm run db:studio` | Просмотр таблиц (Prisma Studio) |

## Структура

```
app/            страницы (App Router)
  (app)/        авторизованная часть: home, tasks, projects, project/[id],
                team, clients, finance, files, notifications, settings
  login/        вход
components/     оболочка (shell, спрайт иконок)
lib/            auth, db, format, perms, ui, history + lib/actions/* (серверные действия)
prisma/         схема, миграции, сид
```

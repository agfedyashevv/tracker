# tb — трекер проектов, задач и финансов

Веб-приложение для команды 5–10 человек: заказчики → проекты → этапы → задачи → подзадачи,
платежи по этапам, файлы, уведомления и права доступа.

## Скриншоты

![Главная — сводка по задачам, срокам и деньгам](docs/screenshots/home.png)

**Главная** — сводка по задачам, срокам и финансам.

![Мои задачи — доска и список с фильтрами](docs/screenshots/tasks.png)

**Мои задачи** — фильтрация по задачам и их сортировка.

![Проекты — карточки с клиентом, сроком, стоимостью и прогрессом](docs/screenshots/projects.png)

**Проекты** — клиент, срок, стоимость, оплачено, прогресс, этапы и команда на одной странице.

![Команда — сотрудники, роли и загрузка](docs/screenshots/team.png)

**Команда** — роли, права и нагрузка на сотрудников.

## Доступ для просмотра

Демо-аккаунт с правами «только просмотр»: видны проекты, задачи, финансы, файлы и команда,
но нельзя оставлять комментарии и менять профиль, фото или пароль. Демо-доступ открыт всем читателям репозитория.

Ссылка на трекер: https://tracker-production-7fecbf5e.up.railway.app/

| Логин | Пароль |
|---|---|
| `read_only@read.ru` | `tb342026!(544+` |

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

## Деплой на Railway

1. В проекте Railway: **+ New → Database → PostgreSQL** — база и приложение должны лежать в одном проекте.
2. У сервиса приложения в **Variables** переменная `DATABASE_URL` задаётся **ссылкой с долларом**: `${{Postgres.DATABASE_URL}}`. Без `$` впереди ссылка не раскрывается, и Prisma падает с ошибкой «URL must start with the protocol postgresql://».
3. **Build Command** (сборка не видит базу, миграции туда не вписывать):
   ```
   npx prisma generate && npm run build
   ```
4. **Pre-deploy command** (здесь база уже видна):
   ```
   npx prisma migrate deploy
   ```
5. Сид (`npm run db:seed`) безопасно оставить в pre-deploy: в `prisma/seed.ts` есть защита — на непустой базе сид пропускает себя сам. Принудительный пересброс: `SEED_FORCE=1 npm run db:seed`.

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

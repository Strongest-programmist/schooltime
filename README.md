# SchoolTime — Лицей №67

Self-hosted сайт школьного расписания на Next.js + Prisma + SQLite.

## Что есть

- **Публичная страница `/`** — только просмотр расписания (для учеников/родителей/учителей).
- **Вход `/login`** — логин и пароль.
- **Админ-панель `/admin`** — редактирование расписания (предмет/учитель/кабинет по ячейкам) и справочников.
- **Управление пользователями `/admin/users`** — только для супер-админа: добавление/отключение/удаление пользователей.

## Роли

- `SUPER_ADMIN` (супер-админ) — может менять всё, включая пользователей.
- `EDITOR` (редактор) — может менять расписание и справочники, но не пользователей.

## Первый запуск (супер-админ)

При первом запуске автоматически создаётся супер-админ из переменных окружения:

- `SUPERADMIN_LOGIN` (по умолчанию `admin`)
- `SUPERADMIN_PASSWORD` (по умолчанию `admin`)

> Важно: смените пароль/логин через переменные окружения перед реальным использованием.

## Переменные окружения

Скопируйте `.env.example` в `.env` (или задайте переменные в окружении):

```env
DATABASE_URL="file:./data/schooltime.db"
SUPERADMIN_LOGIN="admin"
SUPERADMIN_PASSWORD="admin"
SESSION_SECRET="change-me-in-production-please"
SCHOOL_NAME="Лицей №67"
```

## Локальный запуск

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Открыть: http://localhost:3000

## Запуск в Docker

```bash
docker compose up -d --build
```

Приложение будет доступно на `http://127.0.0.1:3010`.

Проверка:

```bash
curl -I http://127.0.0.1:3010
```

Логи:

```bash
docker compose logs -f --tail=100
```

Остановка:

```bash
docker compose down
```

БД SQLite хранится в `./data/schooltime.db` (volume `./data`).

## Примечания

- Данные расписания сохраняются в SQLite.
- Публичная страница не даёт редактировать расписание.
- Для production обязательно задайте свой `SUPERADMIN_PASSWORD` и `SESSION_SECRET`.

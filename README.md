# Server

Professional backend API built with **Hono** on **Bun**, featuring JWT auth, Zod validation, structured logging, and SQLite persistence via `bun:sqlite`.

## Stack

- **Runtime:** [Bun](https://bun.sh)
- **Framework:** [Hono](https://hono.dev) v4
- **Validation:** [Zod](https://zod.dev) + `@hono/zod-validator`
- **Database:** SQLite via Bun's native `bun:sqlite`
- **Auth:** JWT (HMAC-SHA256 via Web Crypto) + PBKDF2 password hashing
- **Language:** TypeScript (strict)
- **Lint/format:** Biome

## Getting started

```sh
bun install
cp .env.example .env
```

## Environment variables

| Variable         | Default            | Description                                    |
| ---------------- | ------------------ | ---------------------------------------------- |
| `NODE_ENV`       | `development`      | `development` \| `production` \| `test`       |
| `PORT`           | `3000`             | HTTP port                                      |
| `DATABASE_FILE` | `./data/app.db`    | SQLite database file path (SQLite mode)       |
| `DB_TYPE`        | `sqlite`           | `sqlite` \| `mysql`                           |
| `MYSQL_HOST`     | `localhost`        | MySQL host (MySQL mode)                        |
| `MYSQL_PORT`     | `3306`             | MySQL port (MySQL mode)                        |
| `MYSQL_USER`     | `root`             | MySQL user (MySQL mode)                        |
| `MYSQL_PASSWORD` | ``                 | MySQL password (MySQL mode)                    |
| `MYSQL_DATABASE` | `app`              | MySQL database name (MySQL mode)              |
| `JWT_SECRET`     | —                  | **Required.** Min 32 chars. Signs auth tokens |
| `JWT_EXPIRES_IN` | `7d`               | Token lifetime (e.g. `7d`, `12h`, `30m`)       |
| `CORS_ORIGIN`    | `*`                | Allowed origin(s)                              |

## Database

The backend supports two database backends, selected via `DB_TYPE`:

- **`sqlite`** (default) — file-based SQLite via Bun's native `bun:sqlite`. Schema is created automatically on boot from `DATABASE_FILE`.
- **`mysql`** — MySQL / MariaDB via Bun's native `Bun.SQL` client (`mysql://user:password@host:port/database`). Schema is created automatically on boot.

### MySQL

```env
DB_TYPE=mysql
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your-password
MYSQL_DATABASE=app
```

## Scripts

| Command           | Description                     |
| ----------------- | ------------------------------- |
| `bun run dev`     | Start dev server with hot reload |
| `bun run build`   | Build for Bun runtime           |
| `bun run start`   | Run built output                |
| `bun run typecheck` | TypeScript type check         |
| `bun run lint`    | Biome lint                      |
| `bun run format`  | Biome format + lint fixes       |
| `bun test`        | Run tests                       |

## Project structure

```
src/
  index.ts            # Bun.serve bootstrap
  app.ts              # Hono app assembly (middleware, routes, error handling)
  config.ts           # Environment validation (Zod)
  types.ts            # Shared Hono context types (AppEnv)
  lib/
    auth.ts           # JWT sign/verify, PBKDF2 password hashing
    db.ts             # SQLite schema + data access
    errors.ts         # AppError + helpers
    logger.ts         # Structured JSON logging
    response.ts       # Success/error response helpers
  middleware/
    auth.ts           # Bearer token verification
    cors.ts           # CORS
    error.ts          # Error → JSON envelope
    logger.ts         # Request logging
    notFound.ts       # 404 handler
  routes/
    health.ts         # Liveness + readiness
    auth.ts           # register / login / logout / me
    users.ts          # profile endpoints
    todos.ts          # todo CRUD
  schema/             # Zod request schemas
tests/
  app.test.ts         # API smoke tests
```

## API overview

### Health

- `GET /health` — liveness probe
- `GET /health/ready` — readiness probe (DB check)

### Auth

- `POST /auth/register` — body `{ name, email, password }` → `201 { user, token }`
- `POST /auth/login` — body `{ email, password }` → `{ user, token }`
- `POST /auth/logout` — requires `Authorization: Bearer <token>` → bumps token version (revokes sessions)
- `GET /auth/me` — requires bearer token → current user

### Users

- `GET /users/me` — requires bearer token → current user
- `GET /users/:id` — public profile
- `PATCH /users/me` — requires bearer token, body `{ name? , email? }`
- `DELETE /users/me` — requires bearer token → deletes account + todos

### Todos

- `GET /todos` — requires bearer token → list current user's todos
- `POST /todos` — requires bearer token, body `{ title }` → create
- `PATCH /todos/:id` — requires bearer token, body `{ title? , isDone? }` → update
- `DELETE /todos/:id` — requires bearer token → delete

### Conventions

- Success responses: `{ success: true, data: ... }`
- Error responses: `{ success: false, error: { code, message, details? } }`
- Auth: `Authorization: Bearer <token>`

## Development

```sh
bun run dev     # http://localhost:3000
bun test        # run tests
bun run typecheck
bun run lint
```

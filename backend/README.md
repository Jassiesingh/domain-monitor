# Backend

Express + Prisma backend for authentication, monitor management, logging, scheduling, and alerts.

## Core Responsibilities

- user registration and login
- JWT verification
- profile and password update APIs
- monitor CRUD
- monitor check execution
- monitor log filtering
- uptime and incident summary calculation
- scheduler-driven checks
- alert delivery hooks

## Environment Variables

Create `backend/.env` with real values for:

```env
DATABASE_URL="postgresql://USER:PASSWORD@DB_HOST:5432/monitor?schema=public"
PORT=3000
FRONTEND_URL="https://your-frontend-domain.com"
RUN_MONITOR_SCHEDULER="true"
JWT_SECRET="replace-this-with-a-long-random-secret"
JWT_EXPIRES_IN="7d"
SMTP_HOST="smtp.your-email-provider.com"
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""
ALERT_FROM_EMAIL="alerts@your-domain.com"
```

## Auth and User APIs

### Public

- `POST /auth/register`
- `POST /auth/login`

### Protected

- `GET /auth/profile`
- `PUT /auth/profile`
- `PUT /auth/password`

### Password Update Rules

- verifies current password before update
- enforces minimum password length
- requires confirmation password match
- hashes new password with `bcrypt`

## Monitor APIs

- `GET /monitors`
- `POST /monitor`
- `GET /monitor/:id`
- `PATCH /monitor/:id`
- `DELETE /monitor/:id`
- `GET /monitor/:id/status`
- `POST /monitor/:id/check`
- `POST /monitor/:id/check-now`
- `GET /monitor/:id/logs`

## Current Backend Summary Logic

HTTP monitor detail summaries now include:

- overall uptime percentage
- last 24 hours uptime percentage
- last 7 days uptime percentage
- last 30 days uptime percentage
- recent incidents
- last downtime
- incident summary:
  - total incidents
  - total downtime
  - longest incident
- response time averages

Monitor log filtering supports chart range queries through:

- `from`
- `to`

## Database Notes

The `User` model now includes:

- `name`

Make sure Prisma migrations are applied before using account settings and account hover menu features.

## Scheduler Notes

The scheduler starts only when:

```env
RUN_MONITOR_SCHEDULER="true"
```

Use this on only one backend process in production to avoid duplicate checks.

## Local Commands

```powershell
cd c:\Projects\monitor\backend
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

## Production Commands

```powershell
cd c:\Projects\monitor\backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start
```

## Verification Checklist

- `GET /health` returns `200`
- register and login work
- `GET /auth/profile` works with a valid token
- `PUT /auth/profile` updates user name/email
- `PUT /auth/password` validates current password and updates securely
- monitor creation and editing work
- monitor detail endpoints return uptime and incident summary fields
- chart range log queries return filtered data
- only one scheduler instance is active in production

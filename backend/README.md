# Backend Deployment Notes

## Required Environment Variables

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

## Production Behavior

### CORS

The backend now allows browser requests only from `FRONTEND_URL`.

If your frontend runs at `https://app.example.com`, set:

```env
FRONTEND_URL="https://app.example.com"
```

### Scheduler

The scheduler starts only when:

```env
RUN_MONITOR_SCHEDULER="true"
```

Use this on only one backend process in production.

Examples:

- main API instance: `RUN_MONITOR_SCHEDULER="true"`
- extra API replicas: `RUN_MONITOR_SCHEDULER="false"`

This avoids duplicate cron jobs across processes.

## Production Start Commands

```powershell
cd c:\Projects\monitor\backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start
```

Use `prisma migrate deploy` in production instead of `prisma migrate dev`.

## Manual Deployment Checklist

Before deployment:

- confirm the production PostgreSQL database exists
- confirm `DATABASE_URL` points to production, not local development
- confirm `JWT_SECRET` is long and random
- confirm `FRONTEND_URL` exactly matches the deployed frontend origin
- confirm only one process has `RUN_MONITOR_SCHEDULER="true"`
- confirm SMTP credentials are correct if you want email alerts
- confirm `.env` is not committed to git

After deployment:

- open `GET /health` and confirm it returns `{ "ok": true }`
- register a user and log in successfully
- create a monitor from the frontend
- verify browser requests succeed without CORS errors
- verify one scheduled check is written to `MonitorLog`
- verify alerts still work if SMTP is enabled
- verify no second backend instance is also running the scheduler

## Common Production Mistakes

- leaving `FRONTEND_URL` empty, which can break browser calls
- running multiple backend instances with the scheduler enabled
- using `prisma migrate dev` in production
- building the frontend without `NEXT_PUBLIC_API_URL`
- pointing the frontend at the wrong API domain
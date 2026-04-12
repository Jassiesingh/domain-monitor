# Deployment Checklist

This project is split into:

- `backend` for Express, Prisma, auth, monitor APIs, scheduler, incident summaries, and alerts
- `frontend` for Next.js dashboard, monitor detail pages, chart analytics, notifications, and account UI

## 1. Required Environment Variables

### Backend

Create `backend/.env`:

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

### Frontend

Optional:

```env
NEXT_PUBLIC_API_URL="https://api.your-domain.com"
```

Notes:

- the frontend can now proxy API calls through Next.js rewrites
- if `NEXT_PUBLIC_API_URL` is omitted, local proxy defaults are used
- if you change `next.config.ts`, restart the frontend process

## 2. Database and Prisma

Before deploying the latest account-settings changes:

- apply the migration for `User.name`

Production:

```powershell
cd c:\Projects\monitor\backend
npx prisma generate
npx prisma migrate deploy
```

Local development:

```powershell
cd c:\Projects\monitor\backend
npx prisma migrate dev
```

## 3. Deploy Backend

```powershell
cd c:\Projects\monitor\backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start
```

Notes:

- use `prisma migrate deploy` in production
- do not use `prisma migrate dev` in production
- keep `RUN_MONITOR_SCHEDULER="true"` on only one backend process

## 4. Deploy Frontend

```powershell
cd c:\Projects\monitor\frontend
npm install
npm run build
npm run start
```

If you updated `next.config.ts` rewrites or env vars:

- restart the frontend app after deployment

## 5. Manual Verification Checklist

### Authentication

- login page loads
- register works
- login works and does not bounce back to `/login`
- account initials menu appears in the top-right shell area
- `Account details` link opens `/settings`
- `Account security` link opens `/settings/security`
- logout works

### Dashboard

- sidebar stays visible on authenticated pages
- monitor list loads in dashboard and sidebar
- create-monitor form works
- top-right notification popover opens

### Monitor Detail

- monitor detail page loads summary cards and logs
- chart range filters update smoothly without blank remounts
- chart axes and grouping change by time range
- uptime summary shows `24h`, `7d`, `30d`, and overall
- incident summary and last incident cards render correctly

### Backend

- `GET /health` returns `200`
- `GET /auth/profile` works with valid JWT
- `PUT /auth/profile` updates user data
- `PUT /auth/password` verifies current password and updates correctly
- monitor detail responses include new uptime and incident summary fields
- log filtering works for chart requests

### Scheduler and Alerts

- scheduled checks create `MonitorLog` rows
- `Check Now` works from the UI
- paused monitors do not auto-run
- email alerts work if SMTP is configured
- no duplicate scheduled checks appear from multiple backend instances

## 6. Common Issues

- forgetting to apply the Prisma migration for `User.name`
- wrong frontend/backend domain pair in `FRONTEND_URL` and `NEXT_PUBLIC_API_URL`
- forgetting to restart the frontend after changing `next.config.ts`
- missing `JWT_SECRET`
- enabling the scheduler on more than one server
- building the frontend with stale env settings

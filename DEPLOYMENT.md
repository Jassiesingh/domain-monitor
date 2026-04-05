# Deployment Checklist

This project is split into:

- `backend` for the Express API, scheduler, auth, Prisma, and alerts
- `frontend` for the Next.js dashboard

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

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL="https://api.your-domain.com"
```

## 2. Deploy Backend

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

## 3. Deploy Frontend

```powershell
cd c:\Projects\monitor\frontend
npm install
npm run build
npm run start
```

## 4. Manual Verification Checklist

### Config

- backend `.env` uses the production database URL
- backend `FRONTEND_URL` exactly matches the deployed frontend origin
- frontend `NEXT_PUBLIC_API_URL` exactly matches the deployed backend origin
- `JWT_SECRET` is set and is not a placeholder
- `.env` files are not committed to git

### Backend

- `GET /health` returns `200`
- database migrations applied successfully
- only one process is running the scheduler
- backend logs do not show CORS rejections for the real frontend domain

### Frontend

- login page loads
- register/login works
- dashboard loads monitors
- creating a monitor works
- detail page loads logs and metrics
- no browser CORS errors appear in developer tools

### Scheduler and Alerts

- a scheduled check creates `MonitorLog` rows
- `Check Now` still works from the UI
- paused monitors do not auto-run
- email alerts work if SMTP is configured
- no duplicate scheduled checks appear from multiple backend instances

## 5. Common Issues

- wrong frontend/backend domain pair in `FRONTEND_URL` and `NEXT_PUBLIC_API_URL`
- missing `JWT_SECRET`
- forgetting `prisma migrate deploy`
- enabling the scheduler on more than one server
- building the frontend without `NEXT_PUBLIC_API_URL`
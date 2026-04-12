# Monitor

Full-stack uptime and SSL monitoring app with:

- a Next.js dashboard frontend
- an Express + Prisma backend
- JWT auth
- scheduled health checks
- manual checks
- incident tracking
- uptime analytics
- account settings

## Project Structure

- `frontend`
  Next.js app router UI for dashboard, monitor detail pages, charts, settings, notifications, and account menu.
- `backend`
  Express API for auth, monitors, logs, scheduler, alerts, and Prisma database access.
- `DEPLOYMENT.md`
  cross-project deployment and verification checklist.

## Current Product Overview

### Authentication

- user registration and login
- JWT-based protected routes
- account details page
- dedicated account security page for password changes
- top-right account hover menu with:
  - `Account details`
  - `Account security`
  - `Logout`

### Dashboard

- persistent authenticated shell with sidebar
- sidebar monitor list with active-state highlighting
- monitor overview cards
- create-monitor form
- reusable notification popover in the top-right shell area

### Monitor Detail Experience

- monitor summary cards
- status timeline
- response-time analytics chart
- uptime and incident summary cards
- incident list and last-incident summary
- monitor actions:
  - `Check Now`
  - `Pause` / `Resume`
  - `Edit`
  - `Delete`

### Chart UX

- filter changes update the chart without remounting
- previous chart data stays visible while loading
- chart loading overlay instead of blank state flicker
- analytics-style aggregation:
  - `24h` grouped by hour
  - `7d` grouped by day
  - `30d` grouped by day
  - `1y` grouped by month

### Reliability Metrics

- uptime percentage:
  - overall
  - last 24 hours
  - last 7 days
  - last 30 days
- incident summary:
  - total incidents
  - total downtime
  - longest incident
- last incident:
  - time ago
  - duration

## Local Development

### Backend

```powershell
cd c:\Projects\monitor\backend
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

### Frontend

```powershell
cd c:\Projects\monitor\frontend
npm install
npm run dev
```

## Important Notes

- the frontend now uses Next.js rewrites for `/auth`, `/monitors`, `/monitor`, and `/health`
- by default, local frontend requests proxy to `http://127.0.0.1:3000`
- if you change API host settings, restart the frontend dev server so rewrite config is reloaded
- the backend schema now includes `User.name`
  this requires a Prisma migration before the latest account settings UI works correctly

## Documentation

- frontend details: [frontend/README.md](/c:/Projects/monitor/frontend/README.md)
- backend details: [backend/README.md](/c:/Projects/monitor/backend/README.md)
- deployment: [DEPLOYMENT.md](/c:/Projects/monitor/DEPLOYMENT.md)

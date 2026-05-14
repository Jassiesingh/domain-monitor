# Frontend

Next.js App Router frontend for the monitoring dashboard.

## Main UI Areas

- `/login`
  login form
- `/register`
  registration form
- `/`
  monitor dashboard with sidebar, monitor list, metrics, and create-monitor panel
- `/monitor/[id]`
  monitor detail view with uptime, incidents, chart analytics, logs, and actions
- `/settings`
  account details page
- `/settings/security`
  password change page

## Current Frontend Features

### Shared App Shell

- persistent sidebar for authenticated pages
- top-right notification popover
- top-right account hover menu with initials avatar
- dashboard and monitor detail views share the same shell

### Dashboard

- overview summary cards
- monitor list cards
- create-monitor form
- sidebar monitor navigation

### Monitor Detail

- smooth chart filtering without remounting
- aggregated chart buckets by time range
- status timeline
- uptime cards
- incident summary cards
- response info cards
- incident list

### Account UI

- account hover popover next to notifications
- account details page
- account security page
- logout action from account popover

## API Routing Behavior

The frontend now supports same-origin proxying for the backend through `next.config.ts` rewrites.

Rewritten paths:

- `/auth/*`
- `/monitors`
- `/monitor/*`
- `/health`

This means local development can work even if `NEXT_PUBLIC_API_URL` is not set, as long as the backend is running on the default proxied origin.

Default local backend target:

```txt
http://127.0.0.1:3000
```

## Environment Variables

### Optional for local dev

Create `frontend/.env.local` if you want to point the frontend directly at another backend:

```env
NEXT_PUBLIC_API_URL="https://api.your-domain.com"
```

Notes:

- if omitted, the frontend falls back to same-origin API paths with rewrites
- if you change `NEXT_PUBLIC_API_URL` or rewrite config, restart the frontend dev server

## UI Utilities Added

Shared UI utilities now include:

- `components/ui/button.tsx`
- `components/ui/notification-popover.tsx`
- `components/ui/account-popover.tsx`
- `lib/utils.ts`

Installed UI dependencies:

- `lucide-react`
- `framer-motion`
- `@radix-ui/react-slot`
- `class-variance-authority`

## Local Commands

```powershell
cd c:\Projects\monitor\frontend
npm install
npm run dev
```

## Verification Checklist

- login page loads
- login works and stays on authenticated pages
- dashboard loads monitor list
- notification popover appears in top-right shell area
- account initials popover appears to the right of notifications
- account details page loads current profile
- account security page updates password
- monitor detail page chart filters update smoothly
- no unexpected auth redirect loops occur

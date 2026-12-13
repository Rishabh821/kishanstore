# Kishan Store

Storefront for digital services: prepaid credits, per-order services and subscriptions.
Built with Next.js (App Router), Postgres, Prisma and Razorpay.

## Run locally

1. Copy `.env.example` to `.env` and fill in the values.
2. Install and set up the database:

```bash
npm install
npm run db:migrate
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='choose-a-password' npm run db:seed
npm run dev
```

## Layout

- `prisma/schema.prisma`: all tables. Money is stored in paise as integers.
- `src/lib/session.ts`: signed session cookie.
- `src/lib/dal.ts`: `requireUser` / `requireAdmin`. Every protected page and action calls these.
- `src/proxy.ts`: early redirect for logged-out visitors (not the real check).
- `src/lib/ledger.ts`: credit balance, computed from the append-only ledger.

## Status

Phase 1 (foundation) is done: schema, signup, login, logout, roles, dashboard and admin shells.
Next: credits wallet and Razorpay top-ups.

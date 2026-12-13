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
- `src/lib/razorpay.ts`: Razorpay API calls and signature checks.
- `src/lib/wallet.ts`: credits a captured top-up exactly once.
- `src/app/api/webhooks/razorpay/route.ts`: webhook endpoint.

## Status

- Phase 1 (foundation): schema, signup, login, logout, roles, dashboard and admin shells.
- Phase 2 (wallet): Razorpay top-ups, the credits ledger and transaction history.

Next: service catalogue and orders.

## Razorpay setup

1. Put the test-mode `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env`.
2. In the Razorpay dashboard, add a webhook pointing to `/api/webhooks/razorpay`
   with the events `payment.captured` and `payment.failed`.
3. Put that webhook's secret in `RAZORPAY_WEBHOOK_SECRET`.

A top-up is credited once, whether the checkout confirmation or the webhook arrives first.

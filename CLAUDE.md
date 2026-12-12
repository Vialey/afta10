# Afta 10 — 24-hour market for St. Vincent and the Grenadines

Afta 10 is an online marketplace where vendors who stay open after 10 p.m. list food, groceries,
pharmacy items, phone credit, household goods and services. Customers search, order and pay by card,
then collect or get delivery. Revenue: vendor subscription, an optional customer membership
("Plus", about EC$5/month, to confirm) and a service fee.

The founder is building this step by step and is still confirming several business facts
(see `docs/DECISIONS.md`). Build so those can change without rewrites. Explain choices in plain
language: the founder is learning and will maintain this.

## Current state: skeleton (Dec 2026)

This repo is a working Next.js skeleton. Everything runs in the browser on sample data:

- `src/lib/` — real, tested logic that stays: opening hours in St. Vincent time (`hours.ts`), search with
  typo tolerance and local synonyms (`search.ts`), fees and per-vendor order split (`fees.ts`), chat filter
  (`chatFilter.ts`), money formatting (`money.ts`), types (`types.ts`).
- `src/lib/data.ts` — SAMPLE vendors and items. Replace with the database.
- `src/lib/providers/` — `PaymentProvider`, `KycProvider`, `SmsProvider` interfaces with Mock versions.
  Real providers are not chosen yet. Swap them in `providers/index.ts` only.
- `src/store/AppStore.tsx` — TEMPORARY browser state (localStorage) for cart, account, orders, chat,
  search log and the demo clock. Each part moves to the server in later milestones.
- Pages: home (slideshow + category shelves), search, category, vendor, cart, checkout (sign in → phone →
  card → ID → pay), orders + tracking + chat, account, vendor dashboard (skeleton), admin (skeleton).
- `src/components/DemoBar.tsx` — "pretend the time is" bar for testing. Hide with `NEXT_PUBLIC_SHOW_DEMO_BAR=false`.

Next work is in `docs/ROADMAP.md` (status at the top). The biggest step is moving from browser state to a real
backend: PostgreSQL + Prisma, Auth.js, server actions / route handlers, and Meilisearch.

## Reference material

- `docs/PLAN.md` — full product plan (roles, pages, search, payments, ID checks, chat rules, legal).
- `docs/ROADMAP.md` — milestones in build order. Work one milestone at a time.
- `docs/DECISIONS.md` — decided, assumed and open questions. Update it when something changes.
- `docs/prototype/index.html` — the original clickable prototype (older colours; layout reference only).
- `docs/afta10-logo-original.png` — the logo. Web versions are in `public/brand/`.

## Brand

Colours from the logo, defined in `src/app/globals.css` (`@theme`): night `#0B1D3A`, night-2 `#15305C`,
sun `#FFC93C` (buttons, highlights; text on it is night), cream `#FFF6E3`, paper `#F6F4EF` (page background).
Fonts: Archivo (headings), Inter (body). Keep text contrast at least 4.5:1. Touch targets at least 44 px.

## Tech stack

- Next.js 15 (App Router) + TypeScript (strict) + Tailwind CSS 4. Customer site, vendor dashboard and admin live in one app.
- Planned: PostgreSQL + Prisma; Meilisearch behind a `SearchService` interface; Auth.js (Google + email) with SMS phone
  verification; Docker Compose for local Postgres and Meilisearch.
- Tests: Vitest (`npm test`) for logic in `src/lib`. Add Playwright for the main customer flows.

## Non-negotiable rules

1. **Never store card numbers, CVCs or ID images.** Keep only the provider token, brand, last 4, expiry and cardholder name;
   for ID keep result, ID type, last 4 of the ID number, expiry and name on the ID.
2. **Payments, ID checks and SMS go through the provider interfaces.** Mocks must keep working for development.
   In production these calls run on the server, never in the browser.
3. **ID before card payment.** No card charge until KYC is `verified` and the name on the ID matches the cardholder name
   (`namesMatch`). Verify once per person; re-verify when the ID expires or a new card name does not match.
4. **No buyer–seller contact outside the platform.** Vendor pages show name, area, hours, rating only. Vendors see customers
   as first name + order number. Chat exists only per order and locks 24 h after completion. Every message goes through
   `filterMessage()`; the original is stored for admin review only.
5. **Money is integer cents (EC$).** Never floats. Display with `formatEC`.
6. **Time zone is America/St_Vincent (UTC−4, no daylight saving).** Hours can run past midnight; use `isOpenAt`.
7. **Role checks on the server for every action** (customer, vendor, rider, admin). Never trust the client.
8. Secrets in `.env` (never committed). Keep `.env.example` up to date.

## How to work in this repo

- Before a milestone, read the relevant parts of `docs/PLAN.md` and `docs/ROADMAP.md`, propose a short plan, wait for approval.
- Small, reviewable steps. Run `npm test`, `npm run typecheck` and `npm run lint` before saying something is done.
- Commit after each working step with a clear message.
- Ask before adding a paid service or a heavy dependency.

# Afta 10 — 24-hour market for St. Vincent and the Grenadines

Afta 10 is an online marketplace where vendors who stay open after 10 p.m. list food, groceries,
pharmacy items, phone credit, household goods and services. Customers search, order and pay by card,
then collect or get delivery. Revenue: vendor subscription, an optional customer membership
("Plus", about EC$5/month, to confirm) and a service fee.

The founder is building this step by step and is still confirming several business facts
(see `docs/DECISIONS.md`). Build so those can change without rewrites. Explain choices in plain
language: the founder is learning and will maintain this.

**Start here:** `docs/HANDOFF.md` lists the founder's latest requests, what was built, known limitations and the next
tasks in order.

## Current state (Dec 25, 2026)

Two layers live side by side:

**Real, server-side (database):** accounts, vendors, shopper accounts, cart pricing, checkout and orders. The live site uses the permanent Turso database since Dec 25, 2026.
- Database: SQLite through libsql + Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`, local file `data/afta10.db`).
  Chosen over Prisma because it needs no engine download or Docker; it can move to hosted libsql/Turso, or be ported to PostgreSQL.
- Accounts (`src/lib/auth/`): one `users` table with roles **master**, **admin** (staff), **vendor**, **customer** (shopper).
  One email address = one account, whatever the role. scrypt password hashing,
  httpOnly session cookies (only a hash stored), 5 failed logins → 15 min lockout, 6-digit email codes (`email_codes.purpose`:
  `verify` for sign-up, `reset` for "Forgot password?"). Password change and reset in `src/lib/auth/passwords.ts`: both sign the
  account out everywhere, clear lockouts, write `audit_log` and email a notice; the reset form answers the same for unknown emails.
  Staff created by the master have `must_change_password` and are sent to `/admin/password` until they choose their own.
- Email goes through `src/lib/providers/email.ts`: Resend on the live site once `EMAIL_PROVIDER=resend` and `RESEND_API_KEY` are set
  (`realEmailEnabled()`), a console stand-in everywhere else (previews never email real people; on Vercel it logs only a masked
  address). Email text in `src/lib/emails.ts`. "Send a new code" is limited to 1 a minute and 5 an hour while real email is on
  (`src/lib/auth/codeLimits.ts`, columns on `email_codes`).
- **Vendor account** (`/vendor-account/...`): sign-up with unique email, legal name as on ID/passport, date of birth (18+),
  business street address (private) and area (public); products with photo upload and background colour from
  `src/lib/palette.ts`; store colour and logo; sales dashboard with date-range picker, presets, daily and by-hour charts,
  top products (`src/lib/stats.ts`). New vendors are **pending** until staff approve them; pending stores are hidden.
- **Sign-in pages:** `/account/login` and `/vendor-account/login` both accept shopper and shop accounts and send each to its
  own account (`afterSignIn` in `src/lib/auth/destination.ts`); staff only at `/admin/login`.
- **Shopper account** (`/account/...`): sign-up (name, email, password, email code), sign-in, forgot/change password, details
  with optional phone (`normalisePhone`, not SMS-verified yet) and saved delivery addresses (`customer_profiles`, `addresses`;
  private to the shopper and staff). Loaded with `requireCustomer` / `loadCustomer` (`src/lib/customer.ts`). The header asks
  `/api/me` who is signed in so pages stay static.
- **Cart, checkout and orders** (task 5 stage 2): the browser cart holds only product ids and amounts (`state.basket`);
  `/api/basket` and checkout price it on the server (`src/lib/pricing.ts` pure rules, `src/lib/orders.ts` database). One order
  per shop, the shop's own delivery fee for the address's area (see "Delivery areas") or pickup, 5% service fee. `placeOrders`
  refuses unavailable items and any total the shopper didn't see. Payment is **pretend** (`orders.payment = "pretend"`, no
  card, no money). Each order gets a 4-digit hand-off code. Shopper pages `/orders` and `/orders/[id]` (own orders only).
  Sample shops (`src/lib/data.ts`) are examples only and can't be ordered from.
- **Order steps** (task 5 stage 3, rules in `src/lib/orderFlow.ts`): placed → accepted → ready → completed, or cancelled.
  Vendor tab `/vendor-account/orders` (accept, decline with reason, ready, complete with the shopper's hand-off code, max 5 wrong
  codes, cancel with reason). Shoppers can cancel until accepted. Orders not accepted within 15 minutes are cancelled by
  `expireStaleOrders`, which runs whenever orders are read (no background timer on the Hobby plan). Vendors see the shopper's
  first name only; the delivery address only while the order is accepted or ready. Emails (`src/lib/emails.ts`, order number
  only): new order to the shop; accepted / ready / cancelled to the shopper. Links use `siteUrl()`. Pages refresh themselves
  (`AutoRefresh`). Completed orders count in the vendor sales dashboard.
- **New-order alert** (`src/components/OrderAlert.tsx`, in the vendor account frame): checks `/api/vendor/waiting-orders` every
  15 s; a new order plays a browser-made chime (only after the vendor taps "Turn on sound alerts", remembered per device), vibrates
  Android phones, flashes the tab title and badges "Orders"; the chime repeats every 30 s while an order waits. Works only while
  the vendor account is open; otherwise phone notifications (if turned on) and the new-order email. SMS later.
- **Order chat** (`src/lib/chat.ts`, `/api/orders/[id]/chat`, `OrderChatBox`): only the order's shopper and shop; every message
  goes through `filterMessage()`; `original` (unfiltered) is staff-only (`/admin/messages`) and must never be returned to the
  other side. Locks 24 h after the order finishes; 500 chars; 10 messages a minute. Unread badges via `customerReadAt` /
  `vendorReadAt` on orders; the shop's alert bar also chimes for new messages. No email per message.
- **Staff order desk** (`/admin/orders`, `src/lib/staffOrders.ts`): all orders, today's numbers (St. Vincent day), "needs
  attention" (`attentionReasons`: waiting 10+ min, preparing/ready 2+ h, locked hand-off code, flagged chat), search by order
  number, read-only chat. Never returns the hand-off code. Cancelling (`staffCancelOrder`, `cancelledBy: "staff"`) needs
  `canManageOrders` (master, or admin with "Manage operations"), a reason, and is written to the activity log; both sides emailed.
- **Help, Terms, Privacy** (`/help`, `/terms`, `/privacy`, `PolicyPage`): plain-language DRAFTS with a draft notice, pending
  review by a lawyer in St. Vincent. Support email and "last updated" date in `src/lib/site.ts`. Fees, time limits etc. come
  from code constants, so keep the wording in step when behaviour changes (e.g. the Privacy notice says staff can read chats).
  Every email's footer (`src/lib/emails.ts`) also carries the support address and `HELP_URL` from `site.ts`.
- **Shop guide** (`/help/shops`, Dec 27, 2026): step-by-step guide for shops with real pictures of the demo shop
  (`public/guide/*.webp`, sizes in `src/app/help/shops/shots.json`). Retake them after screen changes with
  `npm run guide:shots` against a local demo site (`npm run setup`, `npm run build`, `npx next start -p 3311`; localhost only).
  Numbers come from code constants. "Print or save as PDF" uses the print styles in `globals.css` (about 8 pages).
  Linked from the Help centre, "Sell on Afta 10" and the shop menu ("Guide").
- **Shop hours and options** (`src/lib/shopHours.ts`, tested): vendors set their own hours at `/vendor-account/hours`
  ("open 24 hours" or per day, closing after midnight allowed), delivery and/or pickup, and a "Pause orders" switch (also on
  the Orders tab). Stored on `vendor_profiles` (`hours` JSON, `offers_delivery`, `offers_pickup`, `paused`, `hours_set_at`).
  A shop that offers pickup must write a `pickup_spot` (`checkPickupSpot`: 5–200 chars, no contact details); shoppers see it
  only on their own accepted/ready pickup order (`pickupSpotFor`, applied in `customerOrder`), never the street address.
  Shops that never set hours stay "open 24 hours, delivery and pickup" with a reminder. Store pages and the home shelf show
  the status; closed or paused shops can't be added to the cart, and `priceBasket` blocks checkout for a closed shop or an
  option it doesn't offer (checked again by `placeOrders`). Real shops use the real time, never the demo clock.
- **Delivery areas and fees** (Dec 27, 2026; `src/lib/areas.ts` list of towns/districts, `src/lib/delivery.ts` pure rules,
  tested): shops choose on `/vendor-account/hours` "everywhere, one fee" or ticked areas with a fee each, plus optional
  minimum order and after-midnight extra (`vendor_profiles.delivery_plan` JSON; null = old placeholder EC$5 everywhere, +EC$3
  after midnight, with a reminder). The fee belongs to the shop. Addresses and shop sign-up pick the area from the list
  (`AreaSelect`, `canonicalArea`; old typed areas still work for "everywhere" shops). The list also has the five mainland
  parishes (`PARISH_AREAS`, for towns not listed; "St. George, St. Vincent" etc. map to them). `priceBasket(..., area)`: no area yet =
  lowest fee shown as "from" (cart); at checkout the chosen address's area gives the exact fee or a refusal (`deliveryRefused`);
  `placeOrders` reads the area from the shopper's saved address, never from the browser. Store pages show "Delivers to…".
- **Small polish** (Dec 27, 2026): shops tap "Mark sold out" / "Back in stock" on the Products list (`setInStock`, own
  products only). Finished orders show "Order again" (`reorderLines` in `src/lib/orders.ts`: own order only, only items still
  available; the cart is priced fresh). The master's "Download data" page (`/admin/downloads`, files from
  `/admin/download/[kind]`, builders in `src/lib/exports.ts`, CSV rules in `src/lib/csv.ts`, tested): shops, products, orders,
  ratings; master only, each download in the activity log. Never put passwords, codes, hand-off codes, shoppers' addresses or
  surnames, or unfiltered text in a download; cells starting with = + - @ are escaped so they can't run as formulas.
- **Product choices** (Dec 27, 2026; `src/lib/productOptions.ts` pure, tested): up to 3 groups per product ("pick one" or
  "pick any up to N", optional "must choose"), each choice with an extra price and its own in-stock tick
  (`products.options` JSON, edited with `OptionsEditor` in the product form, checked by `checkOptionsForm`, ids kept across
  edits). Cart lines carry only the ticked choice ids (`BasketLine.choices`, one line per `lineKey`); `priceBasket` prices
  them with `resolveChoices` and sets aside lines whose choices don't work. Orders keep a copy (`order_items.options_label`,
  `choice_ids`), shown to shopper, shop and staff; Order again reuses them while they still exist. `AddToCart` opens the
  choices panel when a product has choices.
- **Shop checklist** (Dec 27, 2026; rules in `src/lib/shopChecklist.ts` pure, tested; facts loaded by `src/lib/shopReadiness.ts`):
  "Getting started" at the top of the shop account (`ShopChecklist`, replaces the old one-at-a-time reminders): email,
  approval, logo, 3 products with their own photos, hours, delivery areas / pickup spot (only what the shop offers), and
  order alerts (recommended: phone notifications from the server, or sound alerts from this device's `SOUND_KEY`). Every tick
  comes from saved data. Folds to "Your shop is ready for orders" when done. Staff see the same list as "Ready?" on `/admin`.
- Public vendor store: `/store/[id]` (only approved + active). Home page shows a shelf of approved vendors' products.
- **Real search** (`src/lib/liveSearch.ts`, tested): `/search`, category pages and the header suggestions (`/api/suggest`) include
  real products from approved, active shops (listed and in stock), scored in memory with the sample search rules (`scoreText`,
  `SYNONYMS`), open shops first. Sample results show below as "Example shops". Searches with no real results are counted in
  `search_misses` (words and times only, never who) and shown to staff at `/admin/searches`. Swap in Meilisearch later behind
  the same functions.
- **Shop ratings** (`src/lib/ratingRules.ts` pure, `src/lib/ratings.ts`, table `ratings`, tested): the shopper rates a completed
  order 1–5 stars with an optional note (filtered like chat), changeable for 14 days, one per order. Public pages show only
  `RatingChip` ("★ 4.6 (23 ratings)" from 3 ratings, else "New shop"); notes go only to the shop (`/vendor-account/ratings`) and
  staff (`/admin/ratings`, original before filtering). Staff with `canManageOrders` can hide/show a rating with a reason
  (activity log); hidden ratings count nowhere. "Highest rated" sort uses real averages.
- **Home-screen app** (Dec 27, 2026): `src/app/manifest.ts`, icons in `public/app/` and `src/app/apple-icon.png` (redraw with
  `node scripts/make-app-icons.mjs`). `public/sw.js` only shows `public/offline.html` when a page can't load; it stores
  nothing else, so prices, orders and private pages always come from the server. `AppSetup` (root layout) registers it in
  production; `InstallApp` card (shop account frame, `/orders`) offers Chrome's install prompt or iPhone steps, hides once
  installed or after "No thanks".
- **Phone notifications** (Dec 27, 2026; `src/lib/push.ts`, wording in `src/lib/pushMessages.ts`, `/api/push`, `PushToggle` on `/orders`,
  `/account` and the shop frame, `public/sw.js` push handler, tested): Web Push via the `web-push` library, free. Shops: new order, cancelled, new message;
  shoppers: accepted, ready, cancelled, new message (chat at most 1 per order per 2 min). Lock-screen text is the order number
  only. Devices (`push_subscriptions`) are tied to the sign-in session: sign-out, password change/reset and blocking remove
  them; dead devices (404/410) are forgotten; 5 s send timeout so orders never wait. Signing keys are made by the site and
  kept in `app_secrets` (nobody copies them); `VAPID_*` env vars override; `PUSH_NOTIFICATIONS=off` switches it off. Email
  stays the reliable copy. iPhone needs the home-screen app first.
- **Safety basics** (Dec 27, 2026): request limits in `src/lib/rateLimit.ts` (`LIMITS`, table `rate_limits`, hashed connection
  address or account id, fails open): sign-in and reset-code tries, sign-up, "Forgot password?", checkout per shopper,
  `/api/suggest`. Generous because mobile networks share addresses. Content-Security-Policy and Permissions-Policy in
  `next.config.ts` (add any new outside host there, or the browser blocks it). Server errors on the live site email
  support@afta10.com (`src/lib/errorAlerts.ts` via `onRequestError` in `src/instrumentation.ts`): route pattern, error class,
  time and reference only, never the message; at most 1 per page and kind per 15 min, 8 an hour.
- **Master and staff** (`/admin/...`): accounts list with approve / reject / block / unblock / remove / restore, staff
  management (master only), activity log (`audit_log`). Rules in `src/lib/auth/permissions.ts` (tested).
- Uploads: `src/lib/storage.ts` checks real image bytes, 5 MB max, random names, served by `/media/[name]`. Saved in the private
  Vercel Blob store on the live site (`photoStoreConnected()`: `BLOB_READ_WRITE_TOKEN` plus the permanent database), otherwise in
  `storage/uploads/` (or `/tmp` on Vercel). Replaced photos and logos are deleted (`deleteImage`).
- Scripts: `npm run setup` (migrate + demo data), `npm run master:create`, `npm run db:generate` after schema changes.
- **Vercel previews** (`VERCEL_ENV=preview`): use ONLY their own shared test database, Turso `afta10-preview`, connected in Vercel
  for Preview with Connection Name `PREVIEW` (`PREVIEW_TURSO_DATABASE_URL`/`PREVIEW_TURSO_AUTH_TOKEN`, `previewDatabase()` in `src/lib/env.ts`); the live
  `TURSO_*`/`DATABASE_*` settings are never read on previews, even though Vercel shares them with Preview, and a test address
  equal to the live one is refused. Migrations run at the preview build; `src/instrumentation.ts` adds missing demo accounts.
  The master sees "Reset test data" on `/admin` (`resetTestDatabase` in `src/lib/testDatabase.ts`, preview + test database
  only; empties every table but `__drizzle_migrations`, reloads demo accounts). Uploads on previews stay in `/tmp` (never the
  live photo store), so test photos can go missing. Without the test database, previews fall back to a temporary database
  in `/tmp` per server (sign-ins lost between servers). Email codes show on screen.
- **Permanent database** (`TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` or `DATABASE_URL`/`DATABASE_AUTH_TOKEN`, read through
  `configuredDatabase()` in `src/lib/env.ts`; previews never read it (they use `PREVIEW_TURSO_*` only)): migrations run before every Vercel build (`vercel.json` → `npm run vercel-build`);
  `src/instrumentation.ts` only adds missing accounts (master and sample vendor from Vercel env vars on production, demo accounts
  on previews). Sign-up codes show on screen until real email is on (`showEmailCodesOnScreen`).
- **Live site test mode** (production, no permanent database): same temporary database, but only the master from `MASTER_EMAIL`/
  `MASTER_NAME`/`MASTER_PASSWORD` and the sample vendor with `DEMO_VENDOR_PASSWORD` (Vercel env vars). `seedDemo` refuses public demo
  passwords on production. A "Test site" notice is shown; email codes appear on screen (`isTemporaryDatabase`).
- `/media/[name]` only serves a picture publicly once its vendor is approved and active; otherwise only to the owner and staff.
- `src/db/client.ts` opens the connection lazily (builds need no database); app code imports `@/db` (server-only).

**Still browser-only demo (localStorage, `src/store/AppStore.tsx`):** the sample shops and shelves built on `src/lib/data.ts`
(shown as examples), demo clock. `/vendor-dashboard` now redirects to the vendor Orders tab. `/admin/demo` still shows
the old demo's searches and chats.

## Reference material

- `docs/HANDOFF.md` — latest hand-off: requests, what was delivered, limitations, next tasks.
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
- Drizzle ORM + libsql (SQLite locally). Own session-based auth (no Auth.js yet); Google sign-in for customers still to add.
- Planned: Meilisearch behind a `SearchService` interface; SMS phone verification; real email, payment and ID-check providers.
- Tests: Vitest (`npm test`) for logic in `src/lib` (191 tests). Playwright browser tests for the main journeys in `e2e/`
  (shop, shopper with the shop on a second phone, master; config `playwright.config.ts`, steps in `e2e/helpers.ts`):
  `npm run e2e:fresh` (new demo database, build, run) or `npm run e2e` against a running build on port 3311. They share
  one demo database, run one at a time, and must leave it usable for each other (e.g. put changed fees back).
- GitHub runs `.github/workflows/checks.yml` on every pull request and on main: typecheck, lint, logic tests, then the
  browser tests on a throwaway demo database (no secrets). Failure screenshots are kept 7 days as "browser-test-results".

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
   Never log full database errors (they contain query values such as emails and password hashes); see `safeReason` in `src/instrumentation.ts`.
   Never log email addresses, codes or email subjects (`maskEmail`).
   Staff actions go through `whyNot()` in `src/lib/auth/permissions.ts` and are written to `audit_log`.
   Load signed-in users with `requireUser` / `loadVendor`; never export helpers that return user rows from a `"use server"` file.
8. Secrets in `.env` or Vercel environment variables, never committed or printed. Keep `.env.example` up to date.
9. **Exactly one master account.** Created only by `npm run master:create` (or from Vercel env vars at start-up), never from the website.
   Nobody, including the master, can block, remove, demote or otherwise change it from the app. The one exception: the master
   can change its own password, or reset it by email code like any account (approved Dec 25, 2026). Only the master creates staff, sets their permissions, or acts on staff.
10. **Vendor privacy:** legal name, date of birth and street address are visible to the vendor and staff only, never on public pages.

## How to work in this repo

- Before a milestone, read the relevant parts of `docs/PLAN.md` and `docs/ROADMAP.md`, propose a short plan, wait for approval.
- Small, reviewable steps. Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run e2e:fresh` before saying
  something is done; add or update a browser test when a main journey changes. Wait for the GitHub check before merging.
- Commit after each working step with a clear message.
- Work on a branch and open a pull request; check its Vercel preview before merging. Merging into `main` publishes the live site.
- Ask before adding a paid service or a heavy dependency.

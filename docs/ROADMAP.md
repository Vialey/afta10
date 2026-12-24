# Roadmap

**Next tasks:** see the ordered list at the end of `docs/HANDOFF.md` (permanent database, cloud photos, email,
password changes, then customers and orders in the database).

**Status (Dec 24, 2026):** vendor accounts, master/staff accounts, product photos and colours, the vendor sales dashboard
and the activity log are real and stored in the database (parts of M3, M5, M6). The customer shop, cart, checkout and orders are
still the browser-only demo. Next: customers and orders in the database, ordering from real vendor products.

**Earlier status (Dec 12, 2026):** the skeleton covers most of M0 and M1, plus clickable stand-ins for M2–M6
(search, checkout steps, orders, chat filter, vendor dashboard, admin) running on sample data in the browser.
Still to do in M0: Docker Compose with PostgreSQL and Meilisearch, Prisma, Playwright tests.
M1 onward means replacing the browser-only parts with the real server, database and sign-in.

Build in this order. Each milestone should end with something you can run and click through.
Payments, ID checks and SMS use mock providers until real ones are chosen (see DECISIONS.md).

## M0 — Project setup
- Next.js + TypeScript + Tailwind, ESLint/Prettier, Vitest, Playwright
- `docker-compose.yml` with PostgreSQL and Meilisearch; Prisma connected
- `.env.example`, README with "how to run locally"
- Brand colours from the logo (night `#0B1D3A`, sun `#FFC93C`, cream `#FFF6E3`), Archivo + Inter
- Git repository with a first commit

## M1 — Catalogue and storefront (read-only)
- Prisma schema: User, Vendor, VendorHours, Category, Item
- Seed script with the prototype's sample vendors and items
- `isOpenNow(vendor, at)` with past-midnight hours + tests
- Home page: header, category strip with "Open now" toggle, category slideshow, open-now strip, category rows
- Category page and vendor storefront page (no contact details)

## M2 — Search
- `SearchService` interface + Meilisearch implementation; index sync on item/vendor changes
- Search results page with filters and sorts, open-first ranking
- Autocomplete (products / vendors / categories), typo tolerance, synonyms list
- Zero-result logging (SearchLog) and an admin view of top failed searches

## M3 — Accounts
- Auth.js with Google + email; mobile verification via `SmsProvider` (mock)
- Address with map pin (can start with a text field + lat/lng)
- Account page: profile, phone, addresses, ID status, saved cards, subscription

## M4 — Cart, checkout, payments and ID check
- Cart (split into one order per vendor), delivery/pickup, fees, service fee
- `PaymentProvider` (mock): save card as token, charge, refund, webhooks
- `KycProvider` (mock): start check, webhook result, admin review queue for borderline cases
- Enforce: no card payment until KYC verified and names match
- New-account limits and basic fraud flags

## M5 — Orders, vendor dashboard and private chat
- Order status flow with timestamps; vendor accept timer (auto-cancel + refund)
- Vendor dashboard: incoming-order queue with sound alert, accept/reject, mark ready, menu/stock/hours editor
- Customer order tracking page with hand-off code
- Order chat with `filterMessage()`, locking after 24 h, flags to admin

## M6 — Admin console
- Vendor approvals, KYC review queue, disputes and refunds, flagged chats, ban/suspend, reports

## M7 — Subscriptions and payouts
- Vendor monthly plan; customer Plus (about EC$5) — recurring billing via the provider adapter
- Payout records per vendor (weekly), commission calculation

## M8 — Launch readiness
- Security review (auth, role checks, rate limits, headers), backups, error monitoring
- Privacy policy, terms, vendor agreement pages (text from the lawyer)
- Deploy to a managed host; switch mock providers to real ones once chosen
- Pilot: one area, Thursday–Saturday nights, 4 weeks

## Later
- Own riders with masked calling, live location, rider app
- Phone app (PWA first)
- Sponsored listings

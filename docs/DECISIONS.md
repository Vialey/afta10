# Decisions, assumptions and open questions

Update this file whenever something is confirmed or changes.

## Decided
- Marketplace for SVG, focused on after-10 p.m. availability; vendors list items and services.
- Amazon-style layout (search bar, categories, product cards, cart), with Afta 10's own brand and colours.
- Google sign-in available; phone number verified by SMS.
- ID verified once before a person's first card payment; the name on the ID must match the name on the card.
- No buyer–seller contact outside the platform; per-order masked chat only.
- Card data and ID images never stored by Afta 10.

- Database: Drizzle ORM + libsql/SQLite (Dec 24, 2026), instead of Prisma + PostgreSQL. No Docker needed; can be ported to
  PostgreSQL later.
- Permanent database: **Turso** free plan, connected through the Vercel Marketplace; `afta10-live` (Production) and
  `afta10-preview` (Preview), US East region next to the Vercel servers (Dec 24, 2026).
- Picture storage: **Vercel Blob**, private store `afta10-photos-live` (Dec 25, 2026). Chosen over Cloudflare R2:
  no second account or hand-copied keys; the private store keeps the "public only once approved" rule in our own code.
- Email: **Resend** free plan, sending from `codes@afta10.com`; domain **afta10.com** bought through Vercel (US$11.90/year)
  (approved Dec 25, 2026). Gmail app passwords were rejected: personal address, daily caps, ties the business to a personal account.
- Passwords: the master account can change its own password and use "Forgot password?" by email code like everyone else;
  everything else about it stays locked (approved Dec 25, 2026). Keep the master Gmail protected with 2-step verification.
- Shoppers (Dec 25, 2026): orders go into the database with **pretend payments** until a payment provider is chosen and the ID
  check is built (card only stays the plan; cash was not chosen). Shopper sign-in by email first, Google sign-in later. Vendor ID
  check (task 6) on hold. One email address per account across roles.
- Hosting: **Vercel** (Hobby, free) for now; move to Pro (about US$20/month) before taking real orders.
- Accounts: one **master** account (created from the command line only) controls everything; **staff** accounts get only the
  permissions the master ticks (block, remove, manage operations); **vendors** sign up with a unique email, legal name as on
  ID/passport, date of birth (18+) and business address, and are approved by staff before customers see them.
- Vendors choose store and product background colours from a fixed palette built on the Afta 10 colours.

## Assumed for now (confirm later)
| Topic | Assumption | Status |
| --- | --- | --- |
| Currency | EC$ for all prices and fees | To confirm |
| Customer membership | "Plus" at EC$5/month, free delivery | To confirm |
| Vendor subscription | Monthly plan, price not set | Open |
| Service fee | 5% of items | Placeholder |
| Delivery | Pickup + vendor delivers at launch; own riders later | To confirm |
| Coverage | Kingstown and nearby first | To confirm |
| Cash on delivery | Not offered (card only) | To confirm |
| Brand name | Afta 10, "24-hour market" (logo in docs/afta10-logo-original.png) | Decided |

## Open questions (founder is checking)
- **Payment provider:** which provider accepts an SVG-registered business, settles to a local bank,
  supports saved cards, subscriptions and split payouts? (Local bank gateway, PayPal, international gateway, DCash.)
- **ID verification provider:** which one accepts SVG national ID, driver's licence and passport?
- **SMS provider** for one-time codes in SVG.
- **Vendor ID check:** whether vendors also go through the ID verification service before approval.
- **Data protection law** that applies in SVG today (lawyer to confirm), and rules for alcohol and medicine delivery.
- Orders (Dec 25, 2026, placeholders to confirm): a shop has 15 minutes to accept a new order or it is cancelled automatically;
  shoppers can cancel until the shop accepts; the shop sees the delivery address only after accepting. Delivery fee EC$5
  (+EC$3 midnight–6 a.m.), 5% service fee, unchanged.
- Dec 26, 2026 (founder): the 15-minute accept window is confirmed. For pickup, each shop writes its own pickup spot
  (directions, not necessarily its street address), shown to the shopper only after the shop accepts and until the order is
  collected or cancelled. The street address stays private.
- Dec 27, 2026 (founder approved): **delivery areas and fees are set by each shop** on "Hours & delivery": everywhere for one
  fee, or ticked areas with a fee for each, plus an optional minimum order and after-midnight extra (midnight–6 a.m.). The
  **delivery fee belongs to the shop**; Afta 10's 5% service fee is unchanged. Shops that never chose keep the old placeholder
  (everywhere, EC$5, +EC$3 after midnight) and are reminded. Shoppers and new shops pick their town or district from a
  **first list of areas** in `src/lib/areas.ts` (40 on St. Vincent, 5 in the Grenadines): the founder should check it.

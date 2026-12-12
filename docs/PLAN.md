# Late-Night Digital Convenience Marketplace — Website Design Workflow

Dec 5, 2026 · @Vialey

## Overview

The platform is an online late-night marketplace for St. Vincent and the Grenadines. Vendors who stay open after 10 p.m. (food, groceries, pharmacy items, phone top-ups, household basics, services) list what they sell; customers search, order and pay in one place, then collect or get delivery. The platform earns from a small monthly subscription and, optionally, a per-order commission.

Three of the original requirements are kept but adjusted, because the straight version would hurt sign-ups or create legal risk:

- **ID with every card.** Verify identity once, when a card is first added, through a verification provider. Do not ask for an ID on every transaction, and do not store raw ID images on your own server.
- **No cross-communication.** Block phone numbers, emails and outside links between buyers and sellers, but keep a masked in-app chat tied to each order. Late-night orders always need "I'm outside" or "item is out of stock" messages.
- **Looks like Amazon.** Copy the layout pattern (top search bar, category menu, product grid, cart, order history). Do not copy Amazon's logo, colours, name or wording.

### Decisions to settle before design starts

| Decision | Options | Suggested starting point |
| --- | --- | --- |
| Subscription currency | EC$5 or US$5 (about EC$13.50) | EC$5 for customers; price vendors separately |
| Who pays the subscription | Customers, vendors, or both | Vendors pay monthly; customers free at launch, optional paid tier later (free delivery, late-night priority) |
| Fulfilment | Pickup only, vendor delivers, or platform riders | Pickup + vendor delivery at launch; own riders in phase 2 |
| Service hours | 10 p.m.–6 a.m. only, or 24/7 with a night focus | 24/7 listing, with an "Open now" filter as the headline feature |
| Coverage | Kingstown area first, or mainland-wide | Kingstown and nearby (Arnos Vale, Calliaqua, Villa) first |
| Cash on delivery | Allow or card only | Card and wallet only, to match the ID-verified payment rule |

A $5 customer subscription is a hard sell before people trust the service. Most marketplaces charge vendors first and add a customer membership once the service is reliable.

## User roles

Four roles share one login system; each sees a different dashboard.

| Role | Signs up with | Can do | Cannot do |
| --- | --- | --- | --- |
| Customer | Google account or email + phone | Search, order, pay, track, rate, chat about an open order | See vendor phone, email or address beyond the pickup point |
| Vendor | Business form + owner ID + business registration | List items and services, set hours, accept or reject orders, mark ready, see payouts | See customer phone, email or card; contact customers outside an order |
| Rider (phase 2) | Application + ID + driver's licence + vehicle details | Accept delivery jobs, see drop-off pin for the active job only | See customer details after delivery is complete |
| Admin | Invited by you | Approve vendors, review ID checks, handle refunds and disputes, read flagged chats, ban accounts | — |

Vendor onboarding is manual at launch: an admin approves each vendor after checking registration, a food-handler certificate where it applies, and a test order.

## Workflow: from idea to launch

Work moves through five phases, with a go/no-go check before design, before the pilot and before expanding. The two biggest risks, too few late-night vendors and no payment provider that fits, are tested before any code is written.

&#91;embedded content: design-to-launch workflow · 5 phases, 3 go/no-go checks\]

Each diamond is a check: if it fails, fix that problem before moving on. The sections below give the detail for each part of the build.

## Storefront design (Amazon-style layout)

The storefront follows the familiar big-marketplace pattern: a dark top bar with a wide search box, a category strip under it, and a grid of product cards. Design mobile-first; most Vincentians will order from a phone.

### Pages to design

1. **Home** — "Open now near you" carousel, category tiles (Hot food, Groceries, Drinks, Pharmacy & personal care, Phone & top-up, Household, Services), late-night deals, reorder strip.
2. **Search results** — filter sidebar (drawer on mobile), sort menu, product cards with photo, price in EC$, vendor name, rating, prep time and an Open / Closes in 20 min badge.
3. **Product page** — photo gallery, price, options (size, add-ons), stock, vendor card (name, rating, hours, area only), Add to cart and Buy now.
4. **Vendor storefront** — banner, hours, menu sections, ratings. No phone, email or social links.
5. **Cart and checkout** — one cart per vendor (or split into separate orders automatically), pickup or delivery, saved address pin, saved card, order total with fees shown before paying.
6. **Order tracking** — status steps (Placed → Accepted → Preparing → Ready / Out for delivery → Done), masked order chat, Report a problem.
7. **Account** — profile, Google link, addresses, payment methods, ID status, subscription, order history.
8. **Vendor dashboard** — incoming-order queue with sound alert, menu and stock editor, hours, payouts, ratings.
9. **Admin console** — vendor approvals, ID review queue, disputes and refunds, flagged chats, reports.

### Header components

- Logo (your own brand) at left, then a location chip ("Deliver to Kingstown").
- Search bar with category dropdown and autocomplete.
- Account menu, Orders, Cart with item count.
- Category strip with an "Open now" toggle always visible.

### Design tools

Sketch the screens as wireframes first (Figma free tier works), test them with 5–10 people who are out late (shift workers, nurses, taxi drivers, students), then move to full designs.

## Search engine design

Search must answer one question fast: "What can I get right now, near me?" Use a dedicated search engine (Meilisearch or Typesense, both free and self-hostable; Algolia if you prefer a paid hosted service) rather than plain database queries. They give typo tolerance, instant results and filters out of the box.

### What gets indexed

| Field | Purpose |
| --- | --- |
| Title, description, tags | Main text match |
| Category, sub-category | Filters and facets |
| Vendor name, vendor area | "KFC Kingstown", "pharmacy Calliaqua" |
| Price (EC$) | Price filter and sort |
| Vendor opening hours (per weekday) | Computes "open now" at query time |
| Vendor location (lat/long) | Distance sort and delivery radius |
| In stock (yes/no) | Hide or grey out sold-out items |
| Rating, order count | Ranking |
| Local synonyms | See below |

### Ranking order

1. Open now (closed vendors drop to the bottom or hide, user's choice).
2. Text relevance (typo-tolerant).
3. Distance or delivery time.
4. Rating and recent order count.
5. Promoted listings, clearly labelled "Sponsored" (a later revenue source).

### Features

- **Autocomplete** after 2 characters, showing products, categories and vendors in separate groups.
- **Typo tolerance** ("chiken roti" still finds chicken roti).
- **Local synonym list** you maintain: roti / wrap, bake / fried bake, soft drink / sweet drink, top-up / credit / Flow / Digicel, Panadol / paracetamol.
- **Filters**: Open now, category, price range, delivery or pickup, rating, distance.
- **Sorts**: Relevance, Nearest, Lowest price, Highest rated, Fastest prep.
- **Zero-result handling**: suggest nearby categories and log the search term. The log of failed searches tells you which vendors to recruit next.
- **Recent and popular searches** on the empty search screen.

### Keeping the index fresh

Every time a vendor edits an item, changes stock or hours, the backend pushes the change to the search index within seconds. Run a full re-index nightly as a safety net.

## Accounts, Google sign-in and subscription

Let people sign up with one tap using "Continue with Google" (Google OAuth), plus email-and-password as a backup. Link a verified mobile number to every account by SMS code, because delivery and fraud checks depend on it.

### Account set-up flow

1. Continue with Google (or email + password).
2. Verify mobile number by SMS one-time code.
3. Set default address with a map pin (street names are often not enough at night).
4. Browse freely; ID and card are asked for only at first checkout.

Asking for ID before someone has even browsed loses most sign-ups. Ask at the moment it is needed.

### Subscription

- Use the payment provider's recurring billing (subscriptions) feature, not your own scheduler.
- Plans to set up: **Vendor monthly** (core revenue) and, later, **Customer plus** at about EC$5/month (free or reduced delivery fee, priority at peak hours).
- Offer the first month free; send a reminder 3 days before each renewal; let users cancel from the Account page in one click.
- Failed renewal: retry after 1, 3 and 7 days, then pause the benefits (vendors: listings hidden) rather than deleting the account.

## Payments, saved cards and ID verification

Card numbers must never touch your own server. The payment gateway shows its own secure card form, stores the card and gives you back a token ("card ending 4417"). This keeps you out of the heavy PCI DSS card-security audit and is how every serious marketplace works.

### Choosing a payment provider

The provider must work for a business registered in SVG, settle to a local bank account, support recurring billing, and ideally split each payment between vendor and platform. Talk to these before building:

| Route | Why consider it | Check before committing |
| --- | --- | --- |
| Your bank's e-commerce merchant gateway (Bank of SVG, CIBC Caribbean, Republic) | Settles in EC$ to a local account; banks in the region issue online merchant accounts through card gateways | Fees, whether it supports saved cards and subscriptions, split payouts |
| PayPal (business account) | Accepted in SVG; familiar to customers; has subscriptions | Withdrawal route to a local bank, fees, marketplace (split payment) approval |
| International gateway (Stripe, Adyen and similar) | Best developer tools and built-in marketplace payouts | Whether an SVG-registered company can open an account at all; some need a US or EU entity |
| DCash (ECCB digital EC dollar) | Local, low-cost wallet payments | Current status and merchant API availability |

If no provider supports split payouts, collect the full payment into the platform's account and pay vendors weekly by bank transfer, minus your commission.

### ID verification (KYC)

The safety rule becomes: **a card cannot be used until the account holder's ID is verified, and the name on the ID must match the name on the card.**

1. At first checkout, the user adds a card through the gateway form; 3-D Secure (bank one-time code) confirms they control it.
2. The user photographs their ID (national ID, driver's licence or passport) and takes a live selfie.
3. A verification provider (Veriff, Sumsub, Onfido and similar; confirm they accept SVG documents) checks the ID is genuine, matches the selfie and returns pass / fail / review.
4. The platform stores only the result, the ID type, last 4 digits of the ID number and expiry date. The provider keeps the images under its own security.
5. Borderline cases go to the admin review queue.
6. Re-verify when the ID expires, when a new card name does not match, or when fraud rules trigger.

Verifying once per person, not once per transaction, gives the same protection without making every late-night order slower. Vendors and riders go through the same check before they can receive payouts.

### Fraud rules to add at launch

- Limit new accounts to a few orders or a maximum spend in their first week.
- Flag several cards on one account, or one card on several accounts.
- Flag orders far from the account's usual area or unusually large.

## No cross-communication (keeping trade on the platform)

Buyers and sellers never see each other's phone number, email or social handles, and every message passes through the platform. This protects your commission and protects both sides from scams.

### How to enforce it

1. **Hide contact details everywhere.** Vendor pages show business name, area and hours only. Customers appear to vendors as first name + order number.
2. **Order-bound chat only.** A chat opens when an order is placed and locks 24 hours after it is completed. No general "message this seller" button.
3. **Automatic filter.** Block or mask phone numbers (including spelled-out digits like "four five six"), emails, links, and words such as WhatsApp, Instagram, "call me", "cash app". Replace them with "\[hidden\]" and warn the sender.
4. **Masked calling (phase 2).** If riders need to call customers, use a number-masking service so neither side sees the real number.
5. **Delivery hand-off code.** The customer gives the rider or vendor a 4-digit code at hand-over, which proves delivery without exchanging details.
6. **Rules and penalties.** Terms of service ban off-platform deals. First offence: warning. Repeat: suspension. Repeated flagged messages go to the admin queue.
7. **Make staying worth it.** Buyer protection (refund if the order never arrives) and vendor payment guarantee only apply to on-platform orders. That is the strongest reason for both sides to stay.

No filter catches everything; the incentives in step 7 do most of the work.

## Late-night operations and delivery

The website is the easy part; a reliable night-time supply of open vendors and safe delivery decides whether this works.

- **Recruit 10–15 vendors before launch**: late bars with kitchens, roti and BBQ stalls, gas-station shops, 24-hour pharmacy if any, mini-marts, phone credit sellers. A home cook with a food-handler permit can also join.
- **Vendor hours are live data.** Vendors tap "Open" and "Closed"; if they miss three orders in a row, the system closes them automatically.
- **Order acceptance timer.** Vendor has 3–5 minutes to accept, or the order is cancelled and refunded automatically.
- **Delivery zones and fees** by distance, with a higher night fee after midnight. Start with a tight zone you can serve well.
- **Rider safety**: well-lit pickup points, no cash carried (card-only helps here), live location sharing with admin, ability to refuse an address.
- **Customer safety**: rider name and photo shown, hand-off code, rating after every order.
- **Support line**: someone on call during operating hours for stuck orders, at least through the first months.

## Tech stack and architecture

One backend serves three web apps (customer, vendor, admin); card and ID handling is delegated to specialist providers so the platform never holds raw card numbers or ID images.

&#91;embedded content: system architecture · 3 apps, 1 backend, 4 outside services\]

Card details go straight from the customer's browser to the payment gateway's secure form; the backend only receives a token and the payment result.

| Layer | Recommended | Notes |
| --- | --- | --- |
| Frontend | Next.js (React) + Tailwind CSS | Fast pages, good for search engines; install as a phone app (PWA) later |
| Backend API | Node.js (NestJS) or Python (Django) | Pick the language your team already writes |
| Database | PostgreSQL + PostGIS | PostGIS handles distance and delivery zones |
| Search | Meilisearch or Typesense | Typo tolerance, filters, instant results |
| Sign-in | Google OAuth through NextAuth, django-allauth or Firebase Auth | Add SMS one-time codes for phone verification |
| Chat | WebSockets (Socket.IO) with server-side filtering | Messages saved for dispute review |
| Maps | Google Maps or OpenStreetMap | Address pins and delivery distance |
| Hosting | Managed cloud (DigitalOcean, AWS, Render) | Start small and scale as orders grow |

A faster but less flexible route is a ready-made multi-vendor platform (Sharetribe, WooCommerce + Dokan, CS-Cart Multi-Vendor). It gets a test version live in weeks, but the ID-before-card rule and the chat filter are harder to enforce there. A sensible path is to prototype on one of them to test demand, then build the custom version.

## Legal, privacy and security

Holding people's ID data and payment tokens makes the platform a target, so security and a clear privacy policy are needed from day one, whatever the local law requires.

### Legal points to check with a local lawyer

- **Data protection law.** Sources disagree on SVG's current position: the [UWI data-protection resource](https://uwi.edu/data-protection/pg-external_svg.php) describes the Privacy Act 2003 as covering public authorities and not currently enforced, while other summaries refer to a newer Data Protection Act. Confirm what applies before collecting ID data, and design to a GDPR-like standard anyway, since card schemes and verification providers expect it.
- **Business set-up**: register the company, open a business bank account, get a merchant account.
- **Electronic contracts**: online terms of service, refund policy and vendor agreement (SVG has an Electronic Transactions Act).
- **Vendors' own licences**: food-handler and health permits; pharmacy rules for medicines.
- **Alcohol and tobacco**: check delivery rules and add age checks (the ID verification helps here).
- **Cybercrime Act 2016**: useful for reporting fraud and account takeover.

### Security basics

- HTTPS everywhere; passwords hashed; two-factor login for vendors and admins.
- Card data only at the gateway (tokens only on your side); ID images only at the verification provider.
- Role-based access: admins see ID results, not images, unless reviewing a case; every admin view is logged.
- Daily encrypted backups stored off the main server.
- Rate limits on login, search and chat to stop bots and scraping.
- Privacy policy saying what you collect, why, how long you keep it and how a user can delete their account.

## Launch checklist

- [ ] Settle the six decisions in the Overview table
- [ ] Survey 50+ people about late-night needs and what they would pay
- [ ] Sign letters of intent with at least 10 vendors
- [ ] Get written answers from 2–3 payment providers on SVG support, subscriptions and split payouts
- [ ] Choose an ID verification provider that accepts SVG documents
- [ ] Lawyer review: terms, privacy policy, vendor agreement, alcohol rules
- [ ] Wireframes for the 9 pages, tested with real night-time users
- [ ] Build MVP: accounts, Google sign-in, vendor listings, search, cart, checkout, order tracking, masked chat, admin console
- [ ] Security check and test payments end to end
- [ ] Soft launch in one area, Thursday–Saturday nights, for 4 weeks
- [ ] Review failed searches, cancelled orders and ratings; fix, then widen the zone

## Sources

- [UWI — Data protection laws: St Vincent and the Grenadines](https://uwi.edu/data-protection/pg-external_svg.php)
- [Wise — Payment methods in St Vincent and the Grenadines](https://wise.com/gb/hub/payment-methods/saint-vincent-and-the-grenadines)
- [Council of Europe Octopus — SVG cybercrime legislation](https://www.coe.int/web/octopus/-/saint-vincent-and-the-grenadines)

# Hand-off to Claude Code — 24 December 2026

This file records what the founder (Vialey) asked for on 24 Dec 2026, what was built, how it was checked,
what is still temporary, and what to do next. Read it with `CLAUDE.md`, `docs/ROADMAP.md` and `docs/DEPLOY.md`.

## Where things stand

- **Repository:** `Vialey/afta10` (public). `main` deploys automatically to the live site, **https://afta10.vercel.app**.
- **Merged today:** pull request #2, "Vendor accounts, master account and staff permissions, sales dashboard".
- **Live site mode:** "test mode": no hosted database yet. Each Vercel server keeps a temporary SQLite file in `/tmp`,
  created at start-up by `src/instrumentation.ts`. Only two accounts are created there, from Vercel environment variables
  (Production): the master (`MASTER_EMAIL`, `MASTER_NAME`, `MASTER_PASSWORD`) and the sample vendor `vendor@afta10.test`
  (`DEMO_VENDOR_PASSWORD`). All four are set. Never print, log or commit their values.
- **Preview links** (pull requests): same temporary database, filled with the public demo accounts listed in the README.

## Today's requests and what was delivered

### 1. Vendor accounts with a unique email
**Asked:** a login system for vendors: sign up with a unique email address, their name as on their ID or passport, their
birth date and the address of the business. Label it "Vendor account".

**Built:**
- `/vendor-account/signup`, `/vendor-account/login`, `/vendor-account/verify` (6-digit email code).
- One account per email: stored lowercased, unique index `users_email_unique`, duplicate check with a friendly message.
- Legal name (full name, at least two words), date of birth (18+, `ageOn` in `src/lib/validation.ts`), business name,
  street address (private), town/district (public).
- Passwords: scrypt (`src/lib/auth/password.ts`), 10+ characters with letters and a number; 5 failed sign-ins lock the
  account for 15 minutes; sessions are httpOnly cookies with only a sha256 hash stored (`src/lib/auth/session.ts`).
- Every signed-in vendor page carries the **Vendor account** label (`src/app/vendor-account/(app)/layout.tsx`).
- New vendors are **pending**; their store is hidden until staff approve them.

### 2. Photo uploads and background colours
**Asked:** vendors can upload pictures and have basic control of the background colours behind their products, using
strong colours or a hint of them, in the site's colour scheme (purple, blue, brown, red, yellow, etc.).

**Built:**
- Product photos and a store logo (`src/lib/storage.ts`): JPEG/PNG/WebP only, checked by the file's actual bytes, 5 MB
  max, random file names, served by `/media/[name]`. A picture is public only once its vendor is approved and active.
- Palette of 11 colours in `src/lib/palette.ts` (night blue, sun yellow, purple, blue, teal, green, brown, orange, red,
  pink, soft grey). Each has a soft tint (behind pictures) and a strong accent (store banner).
- Store colour on `/vendor-account/store`; per-product colour or "use my store colour" in the product form, with a live
  preview of the customer view.

### 3. Vendor sales dashboard with a date range
**Asked:** a dashboard showing their sales and basic statistics over periods they choose with a date range.

**Built:** `/vendor-account` (`src/app/vendor-account/(app)/page.tsx`, logic in `src/lib/stats.ts`):
- From/To date pickers plus Last 7 / 30 / 90 days and This month.
- Sales, orders, cancelled, average order, items sold, change against the previous period of the same length.
- Sales-by-day chart (with a table view), orders-by-hour chart (busiest hour highlighted), top products.
- All dates in St. Vincent time (UTC-4); late-night orders land on the right calendar day.
- Sales data today is **sample data** (`orders.is_sample = true`) for the sample vendor. Real orders come with the
  customer-orders milestone.

### 4. One master account with control over all accounts
**Asked:** one master account that decides who can remove people from the system, block them, and has administrative
rights; the master controls all other accounts.

**Built:** `/admin` (`src/app/admin/`), rules in `src/lib/auth/permissions.ts` (`whyNot`, tested):
- Exactly one master. Created only by `npm run master:create` (or, in live test mode, from the Vercel variables), never
  from the website. Nobody, the master included, can block, remove or change it from the app.
- The master creates **staff** accounts and ticks their permissions: block/unblock vendors, remove vendors, manage
  operations (approve/reject vendors). Staff cannot act on the master or on each other; only the master manages staff.
- Accounts list with search and filters; block, unblock, remove (soft: sales kept), restore, approve, reject, each
  with an optional reason. Blocking or removing signs the person out everywhere at once.
- Activity log (`audit_log`) of every staff action, not editable from the app.

### 5. Put it on GitHub and Vercel, test it once, then make it live
**Asked:** upgrade the GitHub repository, pass the updates to Vercel, test on the site, then put it on the live website.

**Done:**
- Work went through pull request #2 with Vercel preview builds; the first preview failed (database opened at build
  time), fixed by opening the connection lazily (`src/db/client.ts`).
- Preview mode and live test mode added (`src/instrumentation.ts`, `src/db/seed.ts`, `src/lib/env.ts`).
- Founder chose "test mode now" and "sample vendor with my own password"; set the four Production variables; PR #2
  was merged and deployed. Start-up logs confirmed the master and sample vendor were created.

## How it was checked

- `npm test`: 28 unit tests (permissions, passwords, stats, uploads, sign-up checks, search, hours, fees, chat filter).
- Browser test, 34 checks (local and preview mode): sign-up errors, email code, product with photo and colour,
  fake image refused, dashboard ranges, approve/block, blocked vendor signed out, limited staff, forged request to block
  the master refused, activity log.
- Live-site simulation, 11 checks: public demo passwords refused on production, private master and vendor passwords
  work, email codes on screen, photos private until approval.
- `npm run typecheck`, `npm run lint`, `npm run build` clean.

## Known limitations (be honest with the founder about these)

1. ~~Test mode is not permanent.~~ Fixed Dec 25: the live site uses the permanent Turso database.
2. **No real email.** Codes show on screen in test mode (`src/lib/providers/email.ts` is a console mock).
3. **Photos:** permanent on the live site once the `afta10-photos-live` Blob store is connected (task 2). Previews still keep them in `/tmp`.
4. **The customer shop is still the browser-only demo** (`src/store/AppStore.tsx`, sample data in `src/lib/data.ts`).
   Vendor products appear on the home page shelf and store pages but cannot be ordered yet.
5. Staff accounts get a temporary password from the master; there is no "change password" or "forgot password" yet.
6. Vendors' legal name/ID are typed, not verified; the plan is a KYC provider check before approval.

## Next tasks, in order

Work on a branch and open a pull request for each; check the Vercel preview before merging into `main`.
Ask the founder before adding any paid service.

1. **Permanent database. DONE (Dec 25, 2026).** Turso database `database-purple-cloud` (free Starter plan) is connected
   through the Vercel Marketplace. The live site switched over with pull request #5: build log "Database is up to date.", and
   start-up created the master and sample vendor (two servers started together; the second was refused as designed). Pull
   requests #4 (code), #5 (previews never use the live database unless `PREVIEW_HAS_OWN_DATABASE=true`) and #6 (no account
   details in start-up logs). Turso is also attached to Preview, which is harmless because of #5; unticking Preview is tidier.
2. **Cloud photo storage. DONE (Dec 25, 2026)** in pull request #7: private Vercel Blob store behind `src/lib/storage.ts`
   (same byte check, 5 MB limit, random names and approval rule), replaced photos and logos deleted, previews kept apart
   (`photoStoreConnected`). Live since Dec 25: store `afta10-photos-live` is connected; first real uploads (a logo and a product photo) worked (see `docs/DEPLOY.md`).
3. **Real email. LIVE (Dec 25, 2026)** (pull request #9): codes are emailed from `codes@afta10.com` through Resend; domain
   afta10.com bought through Vercel (auto-renew on), Resend records and a DMARC record (`p=none`) in Vercel DNS. Setup steps in
   `docs/DEPLOY.md`. Tested by the founder with a real sign-up.
4. **Password changes. LIVE (Dec 25, 2026)** (pull request #10): change password, "Forgot password?" by email code (tested live by
   the founder), staff must replace temporary passwords, the master may change or reset its own password.
5. **Customers and orders in the database** (roadmap M3–M5), approved Dec 25, 2026 in three stages, with **pretend payments**
   (no money moves until a payment provider is chosen and the ID check exists) and **email sign-in first** (Google later):
   - **Stage 1, shopper accounts. LIVE** (pull request #11): sign-up/sign-in/verify/forgot/change password at `/account/...`,
     account page with name, phone (not SMS-checked), saved addresses; header shows who is signed in; staff "Shoppers" filter.
   - **Stage 2, cart and checkout. LIVE** (pull request #12): "Add to cart" on approved vendors' products (home shelf and
     store pages), cart and checkout priced on the server, one order per shop, delivery (saved address) or pickup, 5% service
     fee, pretend payment, hand-off code, shopper order list and order page. Sample shops show "Example shop: can't be ordered
     from". Also: new "Testing" bar wording and a branded 404 page.
     Known gaps: real vendors have no opening hours or delivery options yet (all treated as open, delivery and pickup both
     offered, the vendor delivers); delivery fee has no distance part (no map pins yet); Plus isn't applied to real orders.
     Answered Dec 26, 2026: no street address; each shop writes its own pickup spot instead (see 5b).
   - **Stage 3, shops handle orders. LIVE** (pull request #13, Dec 25, 2026): vendor Orders tab (accept, decline with a reason, ready,
     complete with the shopper's hand-off code, cancel with a reason), auto-cancel after 15 minutes, shopper progress steps and
     cancel-before-accept, emails at each step, pages update themselves, completed orders in the sales dashboard. The old demo
     order desk now leads to the Orders tab.
     Known gaps: no sound alert or text message for new orders (email only, and only when the shop checks); per-order chat;
     staff can't see or help with orders yet; no refunds (nothing to refund while payments are pretend).
5b. **Shop hours and delivery choices. LIVE** (pull request #14) (approved Dec 26, 2026): vendors decide their own hours
   (founder: "business owners can decide their hours"), delivery and/or pickup, and can pause orders; closed or paused shops
   can't take orders.
   **New-order alert. LIVE** (pull request #15): sound, flashing tab, vibration and badge, only while the vendor account is open.
   **Order chat. LIVE** (pull request #16): shopper and shop only, contact details hidden, originals for staff
   ("Flagged messages"), locks 24 hours after the order finishes.
   **Staff order desk. LIVE** (pull request #17): all orders, today's numbers, needs-attention list, staff cancel with reason
   (master or "Manage operations" only, logged).
   **Help centre, Terms and Privacy drafts. LIVE** (pull request #18) (marked as drafts; a lawyer must review them after
   registration). Contact address: support@afta10.com (`src/lib/site.ts`). It forwards to the founder's own inbox through
   ImprovMX (free plan, set up Dec 26, 2026): the domain has MX `mx1`/`mx2.improvmx.com` and an SPF TXT record on the root.
   Resend's sending records (`send`, `rsend`, `resend._domainkey`, `_dmarc`) are separate; don't remove either set.
   Replies go out as support@afta10.com from the founder's Gmail ("Send mail as") through Resend SMTP with its own
   sending-only key named "Gmail reply as support", kept only in Resend and Gmail. Don't delete it with the site's key.
   **Email footer. LIVE** (pull request #19): every email names support@afta10.com and the Help centre.
   **Pickup spot** (approved Dec 26, 2026): shops that offer pickup write their own pickup directions on "Hours & delivery";
   a shopper sees them only on their own pickup order once the shop accepts, until it's collected or cancelled. The 15-minute
   accept window is confirmed (no longer a placeholder).
   **Real search** (approved Dec 26, 2026): search, category pages and search suggestions include real shops' products
   (open first, local words understood); staff see "Searches with no results" (words and times only). No paid service:
   searched in memory, fine for a small catalogue; move to Meilisearch when there are thousands of listings.
   **Phone notifications** (approved Dec 27, 2026): orders and messages notify phones even when Afta 10 is closed (order
   number only). Free; adds the `web-push` library. The signing keys were meant to go into Vercel settings, but the site
   now makes and keeps its own in the database instead, so nobody ever handles them. Emails continue as the backup.
   **Home-screen app** (approved Dec 27, 2026): installable web app (icon, full screen, offline page), no app store.
   Install card in the shop account and on "Your orders"; Help centre explains iPhone and Android steps.
   **Shop ratings** (approved Dec 27, 2026): 1–5 stars after a completed order (14 days to change), public average from 3
   ratings, notes private to the shop and staff, staff can hide unfair ratings (logged). Public written reviews were
   deliberately left out; ask the lawyer before adding them.
   **Safety basics** (approved Dec 27, 2026): limits on repeated sign-ins, sign-ups, password resets, checkouts and search
   suggestions; a content security policy; email alerts to support@afta10.com when the live site errors; security review
   (one fix: the staff accounts page's "back" link is now limited to staff pages). Backups: Turso's free plan keeps about
   24 hours of point-in-time restore (check the Turso dashboard; paid plans keep longer). Restore is done in the Turso
   dashboard or CLI into a new database, then the Vercel database settings point at it.
   That completes the agreed "practical operations" list. Real payments, ID checks, vendor tax numbers and
   Google sign-in wait until the business is registered and the founder has met the tax office, police and bank.
6. Vendor ID check before approval, using the `KycProvider` interface. **On hold** (founder, Dec 25, 2026).

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install packages |
| `npm run setup` | Create the local database in `./data` and load demo accounts and sample sales |
| `npm run dev` | Run at http://localhost:3000 |
| `npm test` / `npm run typecheck` / `npm run lint` | Checks to run before every pull request |
| `npm run master:create` | Create the one master account (reads `MASTER_*` from `.env.local`) |
| `npm run db:generate` | Make a migration after editing `src/db/schema.ts` |

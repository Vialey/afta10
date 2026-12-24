# Afta 10 · 24-hour market

Online late-night marketplace for St. Vincent and the Grenadines.

- **Real accounts (database):** vendor accounts with sign-up, email code, products with photos and colours, store look and a
  sales dashboard; one master account and staff accounts that approve, block and remove vendors, with an activity log.
- **Demo shop (browser only):** storefront, search, cart, checkout steps, order tracking and private chat on sample data.
  Payments, ID checks, text messages and emails are pretend.

## Run it on your computer

You need [Node.js](https://nodejs.org) version 20 or newer.

```bash
npm install
npm run setup      # creates the database in ./data and loads demo accounts and sample sales
npm run dev
```

Then open http://localhost:3000.

### Demo sign-ins (your computer only)

| Account | Email | Password | Sign in at |
| --- | --- | --- | --- |
| Master | master@afta10.test | master-demo-2026 | /admin/login |
| Staff (can block and approve, not remove) | admin@afta10.test | admin-demo-2026 | /admin/login |
| Vendor with 4 months of sample sales | vendor@afta10.test | vendor-demo-2026 | /vendor-account/login |

New vendor sign-ups need an email code: in development it's printed in the terminal running `npm run dev`.

### Your real master account

There is only ever one master account, and it can only be created from the command line, never from the website.
On a fresh database (delete the `data` folder to start over without the demo master):

1. Put `MASTER_EMAIL`, `MASTER_NAME` and `MASTER_PASSWORD` in `.env.local` (see `.env.example`).
2. Run `npm run master:create`.
3. Delete `MASTER_PASSWORD` from `.env.local` and sign in at /admin/login.

## Things to try

1. Use the cream bar at the top to pretend it's a different time of night. Vendors open and close to match.
2. Search with typos or local words: "chiken roti", "Digicel", "Panadol".
3. Add items and check out. Use card 4242 4242 4242 4242, any future expiry, any 3 digits. Type any 6 digits for the
   phone code. For the ID step, pick any image for the ID photo and selfie. The name on the ID must match the card.
4. On your order page, type a phone number or "WhatsApp me" in the chat to see it hidden.
5. Open **Demo order desk** (footer) to accept the demo order as the vendor; **Staff → Demo insights** shows flagged
   messages and searches that found nothing.
7. **Sell on Afta 10** (footer): sign up as a vendor, add products with photos and colours, then approve the store as the
   master at /admin and see it appear on the home page.
6. **Reset demo** in the cream bar clears everything.

## Put it online

See [docs/DEPLOY.md](docs/DEPLOY.md) for step-by-step instructions to publish the demo on Vercel.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app for development |
| `npm test` | Run the logic tests |
| `npm run typecheck` | Check TypeScript types |
| `npm run lint` | Check code style |
| `npm run build` | Production build |
| `npm run setup` | Create/update the database and load demo data |
| `npm run master:create` | Create the one master account |
| `npm run db:generate` | Make a migration after changing `src/db/schema.ts` |

## Working on it with Claude Code

Open this folder in Claude Code. It reads `CLAUDE.md` automatically. A good first message:

> Read CLAUDE.md and docs/ROADMAP.md. Run the tests and start the app so I can see it works.
> Then plan the next step: customer accounts and orders in the database, so customers can order from real vendor products — and wait for my OK.

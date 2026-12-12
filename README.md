# Afta 10 · 24-hour market

Online late-night marketplace for St. Vincent and the Grenadines. This is the **skeleton build**:
the storefront, search, cart, checkout steps, order tracking, private chat, vendor dashboard and admin
all work, using sample data stored in your browser. Payments, ID checks and text messages are pretend.

## Run it on your computer

You need [Node.js](https://nodejs.org) version 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Things to try

1. Use the cream bar at the top to pretend it's a different time of night. Vendors open and close to match.
2. Search with typos or local words: "chiken roti", "Digicel", "Panadol".
3. Add items and check out. Use card 4242 4242 4242 4242, any future expiry, any 3 digits. Type any 6 digits for the
   phone code. For the ID step, pick any image for the ID photo and selfie. The name on the ID must match the card.
4. On your order page, type a phone number or "WhatsApp me" in the chat to see it hidden.
5. Open **Sell on Afta 10** (footer) to accept the order as the vendor, and **Admin** to see flagged messages and
   searches that found nothing.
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

## Working on it with Claude Code

Open this folder in Claude Code. It reads `CLAUDE.md` automatically. A good first message:

> Read CLAUDE.md and docs/ROADMAP.md. Run the tests and start the app so I can see it works.
> Then plan the next step: finishing M0 (Docker with PostgreSQL and Meilisearch, Prisma) — and wait for my OK.

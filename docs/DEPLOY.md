# Putting the demo online: step by step

This takes about 15 minutes. You need a web browser and an email address. You don't need the
terminal, Node.js or Git for the main route below.

You will use two free services:

- **GitHub** stores your project's files online.
- **Vercel** takes those files from GitHub and turns them into a live website with a link. It is made by
  the people behind Next.js, the tool this site is built with.

The free Vercel plan ("Hobby") is fine for a demo. It is meant for non-commercial use, so move to "Pro"
before taking real orders.

---

## Part 1: Unzip the project

1. Find `afta10-vercel-ready.zip` in your downloads.
2. Unzip it. On Windows, right-click → **Extract All** → **Extract**. On a Mac, double-click it.
3. Open the new `afta10` folder. Inside you should see files and folders such as `src`, `public`,
   `docs`, `package.json` and `README.md`. These are what you upload in Part 2.

## Part 2: Put the files on GitHub

### 2a. Create a GitHub account (skip if you have one)

1. Go to **github.com** and click **Sign up**.
2. Enter your email, a password and a username, then confirm the code GitHub emails you.
3. Choose the **Free** plan if asked.

### 2b. Create an empty repository

A "repository" (repo) is a project folder on GitHub.

1. When signed in, click the **+** at the top right → **New repository**.
2. **Repository name:** `afta10`
3. Choose **Private**, so only you can see the code. The website will still be public.
4. **Don't tick** "Add a README file", and leave .gitignore and licence set to "None".
5. Click **Create repository**.

### 2c. Upload the files

1. On the new empty repo page, find the line "…or **uploading an existing file**" and click that link.
2. Open your unzipped `afta10` folder on your computer.
3. Select **everything inside** it (Ctrl+A on Windows, Cmd+A on a Mac) and drag it onto the GitHub page.
   - Drag the **contents** of the folder, not the `afta10` folder itself.
   - If you can see a folder named `.git`, leave it out: hold Ctrl (Windows) or Cmd (Mac) and click it
     to unselect it before you drag. You may not see it at all, which is fine.
4. Wait until GitHub lists all the files. There are about 57.
5. Scroll down and click **Commit changes**.
6. Check: the repo page should now show `src`, `public`, `docs`, `package.json` and so on at the top level.
   If you see only one folder called `afta10`, see "Troubleshooting" at the end.

## Part 3: Publish with Vercel

### 3a. Create a Vercel account

1. Go to **vercel.com** and click **Sign Up**.
2. Choose **Hobby** (free) and type your name.
3. Click **Continue with GitHub** and click **Authorize Vercel** when GitHub asks.

### 3b. Import the project

1. On your Vercel dashboard, click **Add New…** → **Project**.
2. Under "Import Git Repository" you should see `afta10`. Click **Import** next to it.
   - If it's not listed, click **Adjust GitHub App Permissions** (or **Install**). On the GitHub page that
     opens, choose your account, select **Only select repositories** → `afta10` → **Save** (or **Install**).
     Then go back to Vercel and the repo will appear.

### 3c. Settings before the first deploy

On the "Configure Project" page:

1. **Project Name:** `afta10`. This becomes your link: `afta10.vercel.app`. If that name is taken,
   Vercel adds something to it.
2. **Framework Preset:** should already say **Next.js**. Leave it.
3. **Root Directory:** leave it as `./`.
4. Leave **Build and Output Settings** alone.
5. Open **Environment Variables** and add one:
   - **Key:** `NEXT_PUBLIC_SHOW_DEMO_BAR`
   - **Value:** `true`
   - Click **Add**.

   This shows the cream "Pretend the time is" bar. Visitors need it to try the site at night-time
   hours during the day.
6. Click **Deploy**.

### 3d. Wait for it

1. Vercel shows the build log for 1–2 minutes. You don't need to read it.
2. When you see **Congratulations!** with a preview of your site, it's live.
3. Click **Continue to Dashboard**. Under **Domains** you'll see your link, for example
   `https://afta10.vercel.app`. That's the link to share.

## Part 4: Check that it works

Open your link, ideally on your phone as well, and try:

- [ ] The home page shows the slideshow and the shop rows.
- [ ] The cream bar is at the top. Change "Pretend the time is" and watch vendors open and close.
- [ ] Search for `chiken roti` (with the typo). Chicken roti still shows up.
- [ ] Add an item, open the cart and check out. Use any first and last name, any 6 digits for the
      phone code, card `4242 4242 4242 4242`, expiry `08/30`, CVC `123`. For the ID step pick any
      picture for both photos. Then pay.
- [ ] Try card `4111 1111 1111 1111`. It should be refused with "This demo only takes the test card…".
- [ ] On the order page, type "WhatsApp me on 784 555 1234" in the chat. The number gets hidden.
- [ ] In the footer, open **Sell on Afta 10** to accept the order as the vendor, then **Admin**.

Each visitor's cart and orders live only in their own browser. An order placed on your phone won't
show up on your laptop. That's expected until the real backend is built.

## Part 5: Making changes later

Vercel watches your GitHub repo. Whenever the files on GitHub change, it rebuilds the site by itself
within about 2 minutes. Your link stays the same.

- **Small text change:** on GitHub, open the file, click the pencil icon, edit, then **Commit changes**.
- **New version from Claude or a developer:** upload the changed files the same way as in Part 2c
  (**Add file → Upload files**). Files with the same name are replaced.
- **Changing an environment variable** (for example turning off the demo bar) only applies to the next
  build. After saving it in **Settings → Environment Variables**, go to **Deployments**, click **⋯** on the
  top one → **Redeploy**.

## Part 6: Before the real launch

- In Vercel **Settings → Environment Variables**: set `NEXT_PUBLIC_SHOW_DEMO_BAR` to `false` and add
  `ALLOW_INDEXING` = `true` so Google can list the site. Then redeploy.
- **Your own web address** (for example `afta10.vc`): **Settings → Domains → Add**, type the address,
  and follow the instructions Vercel shows. It will tell you exactly what to enter at the company you
  bought the address from.
- Move to the Vercel **Pro** plan once the site makes money.

---

## Troubleshooting

**The build fails with "No Next.js version detected" or "Couldn't find any pages", or the site shows 404.**
The files went into GitHub inside an extra `afta10` folder. Easiest fix: in Vercel open the project →
**Settings** → find **Root Directory** → type `afta10` → **Save** → **Deployments** → **⋯** → **Redeploy**.

**`afta10` doesn't appear in Vercel's import list.**
Vercel isn't allowed to see that repo yet. Follow the "If it's not listed" step in 3b.

**GitHub says there are too many files.**
GitHub's web page takes up to 100 files at a time. Upload the `src` folder on its own first, commit,
then upload the rest with **Add file → Upload files**.

**The cream demo bar is missing.**
The environment variable wasn't added before the first deploy. Add it as in 3c (Settings →
Environment Variables), then redeploy (Part 5).

**Something else is red in the build log.**
Copy the last 20 lines of the log and send them to Claude.

---

## Other route: from the terminal (for later)

If you have Node.js 20+ and Git installed:

```bash
npx vercel
```

Log in when asked and accept the suggested settings. This gives a preview link. `npx vercel --prod`
publishes the main link. Or connect GitHub from the terminal with `git remote add origin
https://github.com/YOUR-NAME/afta10.git` and then `git push -u origin main`.

## What's already set up in the code

- **Search engines stay away** (`src/app/robots.ts` and page metadata) until `ALLOW_INDEXING=true`.
- **Test cards only** in the pretend checkout (`src/lib/providers/mock.ts`). Nothing typed in the demo
  leaves the visitor's browser.
- **Safety headers** in `next.config.ts`.
- **Node 20+** in `package.json`.

---

## Permanent database (Turso)

Without a permanent database the live site runs in **test mode** (below): accounts live in a temporary file on each
Vercel server and vanish when Vercel starts fresh servers. With Turso connected, every server shares one database
that is never wiped.

**Cost:** Turso's free plan (100 databases, 5 GB, 500 million rows read and 10 million rows written a month) is far
more than Afta 10 needs for now. Check turso.tech/pricing for the current numbers.

### What the code does by itself once Turso is connected

- **Before every build** (`npm run vercel-build`, set in `vercel.json`) it creates or updates the tables. If that
  fails, the build stops and the live site keeps the previous version.
- **When a server starts** (`src/instrumentation.ts`) it adds your master account and the sample vendor from the
  private passwords in Vercel (`MASTER_EMAIL`, `MASTER_NAME`, `MASTER_PASSWORD`, `DEMO_VENDOR_PASSWORD`), **only if
  they don't exist yet**. Existing accounts are never changed. Public demo passwords are never used on the live site.
- It reads either `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` (what the Vercel integration creates) or
  `DATABASE_URL` / `DATABASE_AUTH_TOKEN`.
- Sign-up codes keep showing on screen until a real email service is connected (`EMAIL_PROVIDER`), so vendors can
  still finish signing up.

### Steps (about 10 minutes)

1. In Vercel open the **afta10** project → **Storage** tab → **Create Database** (or **Browse Marketplace**) →
   **Turso Cloud** → **Continue**. Accept creating a Turso account through Vercel and choose the **Free** plan.
2. **Live database:**
   - Name: `afta10-live`
   - Region: the one closest to **Washington, D.C. / US East (Virginia)**. The site's servers run there (`iad1`),
     so a nearby database keeps pages fast.
   - When asked which environments to connect, tick **Production only** (untick Preview and Development).
   - Leave the environment variable prefix as suggested, so the names are `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
3. **Test database for preview links** (recommended): preview links never read the live Turso settings. This is a
   safety rule: a preview must never add demo accounts or unmerged table changes to the live database. To give previews
   one shared database (so sign-ins survive): Storage → Create Storage → Turso (free Starter plan), name it
   `afta10-preview`, then **Connect to Project**: project afta10, Environments **Preview** only, database-branch boxes
   unticked, and **Connection Name `PREVIEW`** (Vercel adds `TURSO_` itself, so the names become
   `PREVIEW_TURSO_DATABASE_URL` and `PREVIEW_TURSO_AUTH_TOKEN`; typing `PREVIEW_TURSO` would double it). Then redeploy a
   preview. **Done Dec 27, 2026:** `afta10-preview` (US East) is connected this way and confirmed: sign-ins stay put. Without it, previews use a
   temporary database per server. The master can empty it with "Reset test data" on `/admin` (preview links only).
4. **Deployments** → **⋯** on the newest one → **Redeploy**. Vercel creates the tables during the build.
5. Sign in at `/admin/login` with your master email and password, and check `/admin`.

Never run `npm run db:seed` against the live database: it adds demo accounts with public passwords.

### If you change your master email later

The master is created only once. Changing `MASTER_EMAIL` in Vercel afterwards does nothing; ask Claude to help change
it in the database.

---

## Permanent photo storage (Vercel Blob)

Without a photo store, pictures that vendors upload are saved on the Vercel server's own disk, which Vercel empties
whenever it starts a new server. With a Blob store connected, pictures are permanent.

1. Vercel → **afta10** → **Storage** → **Create** → **Blob**. Name it `afta10-photos-live` (the live store's name) and choose **Private** access.
2. Connect it to the afta10 project. Vercel adds `BLOB_READ_WRITE_TOKEN` itself; never copy it anywhere. The live store
   is attached to all environments, which is safe: previews never use it (see below).
3. Redeploy (merging any pull request does this).

How the code uses it (`src/lib/storage.ts`):
- The store is **private**: no picture can be opened by its Blob address. `/media/[name]` fetches it on the server and
  only shows it publicly once its vendor is approved and active (otherwise only to the vendor and staff).
- It is only used where the permanent database is (`photoStoreConnected()` in `src/lib/env.ts`), so preview links never
  write into the live photo store, even if Preview was ticked by mistake. Previews keep pictures in `/tmp`.
- When a vendor replaces a product photo or the store logo, the old picture is deleted.
- Hobby plan: free within Vercel's monthly Blob allowance (Vercel shows it when you create the store). Hobby is never
  charged extra; if the allowance runs out, Blob pauses until the next month.

## Real email for sign-up codes (Resend)

Until this is set up, sign-up codes are shown on screen. Email services only send to the public from a domain you own,
so this needs a domain (afta10.com, bought through Vercel) and a free Resend account (100 emails a day, 3,000 a month).

1. Vercel → **Domains** → buy `afta10.com`.
2. Create a free account at resend.com → **Domains** → **Add domain** → `afta10.com`. Resend lists DNS records
   (TXT and MX). Add them in Vercel → **Domains** → `afta10.com` → **DNS Records**, then press **Verify** in Resend.
3. Resend → **API Keys** → **Create API key** (permission: Sending access, domain: afta10.com).
4. Vercel → afta10 → **Settings** → **Environment Variables**, **Production** only:
   - `RESEND_API_KEY` = the key, marked **Sensitive**. Paste it only here.
   - `EMAIL_PROVIDER` = `resend`
   - optional `EMAIL_FROM` (default `Afta 10 <codes@afta10.com>`)
5. Redeploy. Codes now arrive by email and no longer show on screen.

How the code uses it: `src/lib/providers/email.ts` picks Resend only when both settings are there and the site is not a
preview link (previews keep codes on screen and never email anyone). "Send a new code" is limited to one a minute and five
an hour per account. If an email fails, the page says so and the person can try again; the log records only the reason.

## Live site in test mode (no hosted database yet)

The live site can run the accounts in **test mode**: a temporary database on Vercel's server that resets whenever
Vercel starts a fresh server (often after a quiet spell). Good for showing people; not for real vendors.

On the live site, test mode creates **only** the accounts whose passwords you keep privately in Vercel. The public demo
passwords in the README never work there.

In Vercel → **afta10** → **Settings** → **Environment Variables**, add these for **Production** only:

| Name | Value |
| --- | --- |
| `MASTER_EMAIL` | the email you'll sign in with |
| `MASTER_NAME` | your full name as on your ID |
| `MASTER_PASSWORD` | a private password, 10+ characters with letters and a number |
| `DEMO_VENDOR_PASSWORD` | a different private password for the sample vendor (vendor@afta10.test) |

Then redeploy (Deployments → ⋯ → Redeploy) so the live site picks them up. Sign in at `/admin/login` (master) or
`/vendor-account/login` (sample vendor). Because data resets, anything created on the live test site can disappear.

To leave test mode, connect Turso as in "Permanent database (Turso)" above.

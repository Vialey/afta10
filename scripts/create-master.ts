// npm run master:create
//
// Creates THE master account. There can only ever be one; this refuses if one exists.
// The master is never created from the website, so nobody can claim it by visiting a page first.
//
// Set these in .env.local first (and remove MASTER_PASSWORD afterwards):
//   MASTER_EMAIL=you@example.com
//   MASTER_NAME="Full Name As On ID"
//   MASTER_PASSWORD=a-long-password-with-1-number
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword, passwordProblem } from "../src/lib/auth/password";
import { db, runMigrations, schema } from "./db";

async function main() {
  const email = process.env.MASTER_EMAIL?.trim().toLowerCase();
  const name = process.env.MASTER_NAME?.trim();
  const password = process.env.MASTER_PASSWORD ?? "";
  if (!email || !name) throw new Error("Set MASTER_EMAIL and MASTER_NAME in .env.local.");
  const problem = passwordProblem(password);
  if (problem) throw new Error(`MASTER_PASSWORD: ${problem}`);

  await runMigrations();
  const existing = await db.select().from(schema.users).where(eq(schema.users.role, "master")).get();
  if (existing) throw new Error(`A master account already exists (${existing.email}). There can only be one.`);
  if (await db.select().from(schema.users).where(eq(schema.users.email, email)).get())
    throw new Error("That email is already used by another account.");

  const id = randomUUID();
  await db.insert(schema.users).values({
    id,
    email,
    legalName: name,
    passwordHash: await hashPassword(password),
    role: "master",
    emailVerifiedAt: new Date(),
  });
  await db.insert(schema.auditLog).values({ id: randomUUID(), actorId: id, action: "master_created", targetId: id });
  console.log(`Master account created for ${email}. Sign in at /admin/login, then delete MASTER_PASSWORD from .env.local.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

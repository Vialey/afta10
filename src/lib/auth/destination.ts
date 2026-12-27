// Where a shopper or shop goes after signing in, whichever public sign-in page they used (pure, tested).
// Shop accounts often land on the shopper page and the other way round, so both pages accept both and send each
// account to its own place. Staff sign in only on /admin/login.

/** Only our own pages: a path starting with one "/" (never "//" or "/\", which could lead to another website). */
export const safeNext = (next: string, fallback: string) => (/^\/(?![/\\])/.test(next) ? next : fallback);

export function afterSignIn(user: { role: string; emailVerifiedAt: Date | null }, next = ""): string {
  if (user.role === "vendor") return user.emailVerifiedAt ? "/vendor-account" : "/vendor-account/verify";
  // A shopper's `next` (e.g. back to checkout) only ever applies to shoppers.
  return user.emailVerifiedAt ? safeNext(next, "/account") : "/account/verify";
}

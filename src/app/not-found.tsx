import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl bg-night p-8 text-center text-cream">
      <p className="text-sm font-bold tracking-widest text-sun uppercase">Error 404</p>
      <h1 className="mt-2 text-3xl font-extrabold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-cream/80">The link may be mistyped, or the page or store is no longer available.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark">Go to the home page</Link>
        <Link href="/orders" className="inline-flex min-h-11 items-center rounded-lg border border-cream/40 px-5 font-semibold hover:bg-night-2">Your orders</Link>
      </div>
    </div>
  );
}

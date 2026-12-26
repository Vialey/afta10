import Image from "next/image";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-12 bg-night text-cream/80">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-8 text-sm sm:px-6">
        <Image src="/brand/afta10-lockup.png" alt="Afta 10, 24-hour market" width={150} height={52} className="h-12 w-auto" />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/vendor-account/signup" className="hover:text-sun">Sell on Afta 10</Link>
          <Link href="/vendor-account/login" className="hover:text-sun">Vendor sign-in</Link>
          <Link href="/admin/login" className="hover:text-sun">Staff</Link>
          <Link href="/help" className="hover:text-sun">Help centre</Link>
          <Link href="/terms" className="hover:text-sun">Terms</Link>
          <Link href="/privacy" className="hover:text-sun">Privacy</Link>
        </nav>
        <span>St. Vincent and the Grenadines</span>
      </div>
    </footer>
  );
}

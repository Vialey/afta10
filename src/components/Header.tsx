"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/data";
import { isOpenAt } from "@/lib/hours";
import { suggest } from "@/lib/search";
import { useNow, useStore } from "@/store/AppStore";
import { DemoBar } from "./DemoBar";

type Option = { label: string; href: string; group: string; badge?: "Open" | "Closed" };

type Me = { firstName: string; role: "master" | "admin" | "vendor" | "customer" } | null;
const ACCOUNT_HOME: Record<NonNullable<Me>["role"], string> = { customer: "/account", vendor: "/vendor-account", admin: "/admin", master: "/admin" };

/** Who is signed in, asked from the server after each page change (so sign-in and sign-out show straight away). */
function useMe(): Me {
  const pathname = usePathname();
  const [me, setMe] = useState<Me>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Me) => live && setMe(data))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);
  return me;
}

type RealSuggestions = { products: string[]; shops: { id: string; name: string; open: boolean }[] };
const NO_SUGGESTIONS: RealSuggestions = { products: [], shops: [] };

/** Real shops' product and shop names for what's being typed, asked from the server after a short pause. */
function useRealSuggestions(q: string): RealSuggestions {
  const [result, setResult] = useState<{ q: string; data: RealSuggestions }>({ q: "", data: NO_SUGGESTIONS });
  const query = q.trim();
  useEffect(() => {
    if (query.length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : NO_SUGGESTIONS))
        .then((data: RealSuggestions) => live && setResult({ q: query, data }))
        .catch(() => {});
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);
  return result.q === query ? result.data : NO_SUGGESTIONS;
}

export function Header() {
  const me = useMe();
  const router = useRouter();
  const { state, patch } = useStore();
  const now = useNow();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLFormElement>(null);
  const count = state.basket.reduce((n, l) => n + l.qty, 0);

  const s = suggest(q);
  const real = useRealSuggestions(q);
  const productNames = [...new Set([...real.products, ...s.products])].slice(0, 6);
  const options: Option[] = [
    ...productNames.map((p) => ({ label: p, href: `/search?q=${encodeURIComponent(p)}`, group: "Products" })),
    ...real.shops.map((v) => ({ label: v.name, href: `/store/${v.id}`, group: "Vendors", badge: (v.open ? "Open" : "Closed") as Option["badge"] })),
    ...s.vendors.map((v) => ({
      label: v.name,
      href: `/vendor/${v.id}`,
      group: "Vendors",
      badge: (now && isOpenAt(v, now) ? "Open" : "Closed") as Option["badge"],
    })),
    ...s.categories.map((c) => ({ label: c.name, href: `/category/${c.slug}`, group: "Categories" })),
  ];

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };

  return (
    <header className="sticky top-0 z-30 bg-night text-cream shadow-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="shrink-0 rounded" aria-label="Afta 10 home">
          <Image src="/brand/afta10-wordmark.png" alt="Afta 10" width={160} height={36} priority className="h-8 w-auto sm:h-9" />
        </Link>

        <div className="hidden text-xs leading-tight text-cream/70 md:block">
          Deliver to
          <span className="block text-sm font-semibold text-cream">Kingstown</span>
        </div>

        <form
          ref={boxRef}
          role="search"
          className="relative order-last flex h-11 w-full min-w-0 rounded-lg bg-white md:order-none md:w-auto md:flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (active >= 0 && options[active]) return go(options[active].href);
            if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (!open || !options.length) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => (a + 1) % options.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (a - 1 + options.length) % options.length);
              } else if (e.key === "Escape") setOpen(false);
            }}
            role="combobox"
            aria-expanded={open && options.length > 0}
            aria-controls="search-suggestions"
            aria-label="Search Afta 10"
            placeholder="Search roti, water, Panadol, phone credit…"
            className="min-w-0 flex-1 rounded-l-lg px-4 text-base text-ink outline-none placeholder:text-mute"
          />
          <button aria-label="Search" className="grid w-14 place-items-center rounded-r-lg bg-sun text-night hover:bg-sun-dark">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </button>

          {open && q.trim().length >= 2 && (
            <div id="search-suggestions" role="listbox" className="absolute top-12 right-0 left-0 z-40 rounded-xl bg-white py-2 text-ink shadow-2xl">
              {options.length === 0 && (
                <button type="submit" className="w-full px-4 py-3 text-left hover:bg-paper">
                  Search for “{q.trim()}”
                </button>
              )}
              {options.map((o, i) => (
                <div key={o.group + o.label}>
                  {(i === 0 || options[i - 1].group !== o.group) && (
                    <p className="px-4 pt-2 pb-1 text-xs font-semibold tracking-wide text-mute uppercase">{o.group}</p>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(o.href)}
                    className={`flex min-h-11 w-full items-center gap-2 px-4 text-left hover:bg-paper ${i === active ? "bg-paper" : ""}`}
                  >
                    <span className="flex-1">{o.label}</span>
                    {o.badge && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${o.badge === "Open" ? "bg-ok-bg text-ok" : "bg-paper text-mute"}`}>
                        {o.badge}
                      </span>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        <nav aria-label="Account" className="ml-auto flex items-center gap-1 text-sm font-semibold md:ml-0">
          <Link href={me ? ACCOUNT_HOME[me.role] : "/account/login"} className="rounded-md px-3 py-2.5 hover:bg-night-2">
            {me ? `Hi, ${me.firstName}` : "Sign in"}
          </Link>
          <Link href={me?.role === "vendor" ? "/vendor-account/orders" : "/orders"} className="rounded-md px-3 py-2.5 hover:bg-night-2">
            Orders
          </Link>
          <Link href="/cart" className="flex items-center gap-1.5 rounded-md px-3 py-2.5 hover:bg-night-2" aria-label={`Cart, ${count} items`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 4h2l2.4 11h11l2-8H6.2" />
              <circle cx="9.5" cy="19.5" r="1.5" />
              <circle cx="17" cy="19.5" r="1.5" />
            </svg>
            Cart
            <span className="rounded-full bg-sun px-2 text-xs text-night">{count}</span>
          </Link>
        </nav>
      </div>

      <nav aria-label="Categories" className="bg-night-2">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 text-sm sm:px-6">
          <button
            onClick={() => patch({ openOnly: !state.openOnly })}
            aria-pressed={state.openOnly}
            className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold ${
              state.openOnly ? "bg-sun text-night" : "text-cream ring-1 ring-cream/40"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${state.openOnly ? "bg-night" : "bg-cream/50"}`} />
            Open now
          </button>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="shrink-0 rounded-full px-3 py-1.5 hover:bg-night">
              {c.name}
            </Link>
          ))}
        </div>
      </nav>
      <DemoBar />
    </header>
  );
}

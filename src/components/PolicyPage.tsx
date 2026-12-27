// Frame for the Help, Terms and Privacy pages: title, draft notice, contents list and readable text width.
import Link from "next/link";
import type { ReactNode } from "react";
import { POLICIES_UPDATED, SUPPORT_EMAIL } from "@/lib/site";

export function PolicyPage({ title, intro, sections, draft = true }: { title: string; intro: ReactNode; sections: { id: string; title: string; body: ReactNode }[]; draft?: boolean }) {
  return (
    <article className="mx-auto max-w-3xl">
      {draft && (
        <p role="note" className="mb-5 rounded-xl border-2 border-dashed border-sun bg-cream p-4 text-sm text-night">
          <b>Draft.</b> Afta 10 is still being set up. This page is a plain-language draft and will be reviewed by a lawyer before Afta 10 fully
          launches. Last updated {POLICIES_UPDATED}.
        </p>
      )}
      <h1 className="mb-2 text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <div className="mb-6 text-lg text-mute">{intro}</div>
      <nav aria-label="On this page" className="no-print mb-8 rounded-xl border border-line bg-white p-5">
        <h2 className="mb-2 text-sm font-bold tracking-wide text-mute uppercase">On this page</h2>
        <ol className="grid gap-1 sm:grid-cols-2">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-9 items-center underline underline-offset-2 hover:text-night">{s.title}</a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="mb-8 scroll-mt-[360px] md:scroll-mt-52">
          <h2 className="mb-3 text-2xl font-bold">{s.title}</h2>
          <div className="policy-text flex flex-col gap-3 leading-relaxed">{s.body}</div>
        </section>
      ))}
      <p className="no-print mt-10 rounded-xl bg-paper p-5">
        Questions? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline">{SUPPORT_EMAIL}</a>. See also the{" "}
        <Link href="/help" className="underline">Help centre</Link>, <Link href="/terms" className="underline">Terms of use</Link> and{" "}
        <Link href="/privacy" className="underline">Privacy notice</Link>.
      </p>
    </article>
  );
}

/** A question and answer that opens on tap (used in the Help centre). */
export function QA({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-line bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold">
        {q}
        <span aria-hidden className="text-mute group-open:rotate-180">▼</span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-line px-4 py-3 leading-relaxed">{children}</div>
    </details>
  );
}

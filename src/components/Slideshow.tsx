"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/data";
import { CategoryArt } from "./CategoryArt";

const INTERVAL_MS = 5000;

export function Slideshow() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovering, setHovering] = useState(false);
  const count = CATEGORIES.length;

  const go = useCallback(
    (i: number) => {
      const el = track.current;
      if (!el) return;
      const next = (i + count) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
      setIndex(next);
    },
    [count],
  );

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing || hovering) return;
    const t = setInterval(() => !document.hidden && go(index + 1), INTERVAL_MS);
    return () => clearInterval(t);
  }, [playing, hovering, index, go]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured categories"
      className="relative overflow-hidden rounded-2xl bg-night"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={() => setHovering(false)}
    >
      <div
        ref={track}
        tabIndex={0}
        aria-label="Slides. Use the left and right arrow keys."
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== index) setIndex(i);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {CATEGORIES.map((c, i) => (
          <div
            key={c.slug}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${c.slide.eyebrow}`}
            className="grid w-full shrink-0 snap-start items-center gap-5 px-6 pt-6 pb-14 text-white sm:px-12 md:grid-cols-2 md:py-12 md:pb-14 lg:px-16"
            style={{ background: c.slide.bg }}
          >
            <div className="order-2 md:order-1">
              <p className="text-sm font-semibold text-sun">{c.slide.eyebrow}</p>
              <h2 className="mt-2 mb-3 text-3xl leading-tight font-extrabold text-balance md:text-4xl lg:text-[44px]">{c.slide.headline}</h2>
              <p className="mb-5 max-w-md text-lg text-white/85">{c.slide.text}</p>
              <Link
                href={`/category/${c.slug}`}
                className="inline-flex min-h-11 items-center rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark"
              >
                Shop {c.name.toLowerCase()}
              </Link>
            </div>
            <div className="order-1 aspect-[16/10] overflow-hidden rounded-2xl bg-white/10 md:order-2 md:aspect-[4/3]">
              <CategoryArt category={c.slug} label={`${c.name} illustration`} />
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => go(index - 1)}
        aria-label="Previous slide"
        className="absolute top-1/2 left-3 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-2xl text-night shadow-lg md:grid"
      >
        ‹
      </button>
      <button
        onClick={() => go(index + 1)}
        aria-label="Next slide"
        className="absolute top-1/2 right-3 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-2xl text-night shadow-lg md:grid"
      >
        ›
      </button>

      <div className="absolute right-0 bottom-2 left-0 flex items-center justify-center gap-0.5">
        {CATEGORIES.map((c, i) => (
          <button key={c.slug} onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === index} className="grid h-8 w-7 place-items-center">
            <span className={`block h-2 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-2 bg-white/45"}`} />
          </button>
        ))}
        <button onClick={() => setPlaying((p) => !p)} className="ml-2 h-8 px-2 text-sm text-white">
          {playing ? "Pause" : "Play"}
        </button>
      </div>
    </section>
  );
}

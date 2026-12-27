"use client";

// "Add to home screen": registers the service worker (offline page only) and offers to install Afta 10.
// Android Chrome gives an install prompt; iPhone has none, so we show Apple's steps instead.
import { useEffect, useState } from "react";

type PromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    __afta10Install?: PromptEvent | null;
  }
}

const DISMISS_KEY = "afta10-install-dismissed";
const INSTALLED_KEY = "afta10-installed";
const EVENT = "afta10-install-ready";

/** In the root layout: registers the service worker and keeps Chrome's install prompt for later. Renders nothing. */
export function AppSetup() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const keep = (e: Event) => {
      e.preventDefault(); // no automatic pop-up: we show our own button where it's useful
      window.__afta10Install = e as PromptEvent;
      window.dispatchEvent(new Event(EVENT));
    };
    const installed = () => {
      window.__afta10Install = null;
      localStorage.setItem(INSTALLED_KEY, "1"); // so the card stays hidden in the browser tab too
      window.dispatchEvent(new Event(EVENT));
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

type Mode = "hidden" | "prompt" | "ios" | "android-menu";

function detect(): Mode {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  if (
    standalone ||
    localStorage.getItem(DISMISS_KEY) ||
    localStorage.getItem(INSTALLED_KEY)
  )
    return "hidden";
  if (window.__afta10Install) return "prompt";
  const ua = navigator.userAgent;
  if (
    /iphone|ipad|ipod/i.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  )
    return "ios";
  if (/android/i.test(ua)) return "android-menu";
  return "hidden";
}

/** The install card. `forShops` changes the wording for the shop account. */
export function InstallApp({
  forShops = false,
  className = "",
}: {
  forShops?: boolean;
  className?: string;
}) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    const update = () => setMode(detect());
    update();
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);

  if (mode === "hidden") return null;
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setMode("hidden");
  };
  const install = async () => {
    const e = window.__afta10Install;
    if (!e) return setSteps(true);
    await e.prompt();
    const { outcome } = await e.userChoice;
    window.__afta10Install = null;
    if (outcome === "accepted") setMode("hidden");
    else setMode(detect());
  };

  return (
    <section
      aria-label="Get the Afta 10 app"
      className={`flex flex-col gap-3 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/app/icon-192.png"
          alt=""
          width={48}
          height={48}
          className="h-12 w-12 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {forShops
              ? "Keep Afta 10 on your shop phone"
              : "Get Afta 10 on your home screen"}
          </p>
          <p className="text-sm text-mute">
            {forShops
              ? "Open your orders in one tap, full screen, like an app."
              : "Open it in one tap, like an app. Free, no app store needed."}
          </p>
          {steps && (
            <ol className="mt-2 list-decimal pl-5 text-sm">
              {mode === "ios" ? (
                <>
                  <li>
                    Tap the <b>Share</b> button (the square with an arrow) in
                    Safari.
                  </li>
                  <li>
                    Scroll down and tap <b>Add to Home Screen</b>.
                  </li>
                  <li>
                    Tap <b>Add</b>.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    Tap your browser&apos;s <b>menu</b> (⋮ or ≡).
                  </li>
                  <li>
                    Tap <b>Add to Home screen</b> or <b>Install app</b>.
                  </li>
                </>
              )}
            </ol>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {!steps && (
          <button
            onClick={install}
            className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark"
          >
            {mode === "prompt" ? "Install app" : "Show me how"}
          </button>
        )}
        <button
          onClick={dismiss}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-mute underline hover:text-ink"
        >
          No thanks
        </button>
      </div>
    </section>
  );
}

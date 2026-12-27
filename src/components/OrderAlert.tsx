"use client";

// New-order alert for shops: checks every 15 seconds while the vendor account is open. A new order plays a chime
// (made by the browser, no sound file), flashes the tab title, vibrates Android phones and shows a badge. While an order
// is still waiting to be accepted, the chime repeats every 30 seconds. Browsers only allow sound after a tap on the page,
// hence the "Turn on sound alerts" button; the choice is remembered on this device.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const CHECK_SECONDS = 15;
const REMIND_SECONDS = 30;
export const SOUND_KEY = "afta10-order-sound";

type Sound = "on" | "off" | null;
const Ctx = createContext<{ waiting: number; chats: string[]; sound: Sound; enableSound: () => void; mute: () => void }>({
  waiting: 0,
  chats: [],
  sound: null,
  enableSound: () => {},
  mute: () => {},
});

function chime(ctx: AudioContext) {
  const start = ctx.currentTime;
  [880, 1320].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = start + i * 0.22;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

export function OrderAlertProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [waiting, setWaiting] = useState<string[]>([]);
  const [chats, setChats] = useState<string[]>([]);
  const knownChats = useRef<Set<string> | null>(null);
  const [sound, setSound] = useState<Sound>(null);
  const known = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef<Sound>(null);
  soundRef.current = sound;

  useEffect(() => {
    const saved = localStorage.getItem(SOUND_KEY);
    setSound(saved === "on" || saved === "off" ? saved : null);
  }, []);

  const play = useCallback(() => {
    if (soundRef.current !== "on") return;
    audio.current ??= new AudioContext();
    if (audio.current.state === "suspended") audio.current.resume().catch(() => {});
    chime(audio.current);
  }, []);

  const enableSound = useCallback(() => {
    localStorage.setItem(SOUND_KEY, "on");
    soundRef.current = "on";
    setSound("on");
    play(); // also proves to the browser that the person tapped, which unlocks sound
  }, [play]);
  const mute = useCallback(() => {
    localStorage.setItem(SOUND_KEY, "off");
    setSound("off");
  }, []);

  // Check for waiting orders.
  useEffect(() => {
    let live = true;
    const check = async () => {
      try {
        const r = await fetch("/api/vendor/waiting-orders", { cache: "no-store" });
        if (!r.ok || !live) return;
        const data = await r.json();
        const ids: string[] = data.waiting ?? [];
        const chatIds: string[] = data.unreadChats ?? [];
        const before = known.current;
        const beforeChats = knownChats.current;
        known.current = new Set(ids);
        knownChats.current = new Set(chatIds);
        setWaiting(ids);
        setChats(chatIds);
        // The first check only learns what is already waiting; later checks alert on anything new.
        const newOrder = before && ids.some((id) => !before.has(id));
        const newChat = beforeChats && chatIds.some((id) => !beforeChats.has(id));
        if (newOrder || newChat) {
          play();
          navigator.vibrate?.([300, 150, 300]);
          if (pathname.startsWith("/vendor-account/orders")) router.refresh();
        }
      } catch {
        /* offline for a moment: try again next time */
      }
    };
    check();
    const t = setInterval(check, CHECK_SECONDS * 1000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [play, pathname, router]);

  // Remind while something is waiting.
  useEffect(() => {
    if (!waiting.length) return;
    const t = setInterval(play, REMIND_SECONDS * 1000);
    return () => clearInterval(t);
  }, [waiting.length, play]);

  // Flash the tab title while something is waiting.
  useEffect(() => {
    if (!waiting.length) return;
    const alertTitle = `(${waiting.length}) New order! · Afta 10`;
    // The page's own title, picked up again after moving to another page during the alert.
    let real = document.title;
    let on = false;
    const t = setInterval(() => {
      if (document.title !== alertTitle) real = document.title;
      on = !on;
      document.title = on ? alertTitle : real;
    }, 1000);
    return () => {
      clearInterval(t);
      if (document.title === alertTitle) document.title = real;
    };
  }, [waiting.length]);

  return <Ctx.Provider value={{ waiting: waiting.length, chats, sound, enableSound, mute }}>{children}</Ctx.Provider>;
}

/** "Orders" in the vendor menu, with the number of orders waiting. */
export function OrdersNavLink({ className }: { className: string }) {
  const { waiting } = useContext(Ctx);
  return (
    <Link href="/vendor-account/orders" className={className}>
      Orders
      {waiting > 0 && (
        <span className="ml-1.5 rounded-full bg-sun px-2 text-xs font-bold text-night" aria-label={`${waiting} waiting`}>
          {waiting}
        </span>
      )}
    </Link>
  );
}

/** The bar under the vendor menu: orders waiting, and the sound switch. */
export function OrderAlertBar() {
  const { waiting, chats, sound, enableSound, mute } = useContext(Ctx);
  const pathname = usePathname();
  const chatNote = chats.length > 0 && (
    <p role="status" className="flex w-full flex-wrap items-center gap-3 rounded-xl bg-cream p-3 font-semibold text-night">
      <span aria-hidden>💬</span> New message{chats.length > 1 ? "s" : ""} on order{chats.length > 1 ? "s" : ""} {chats.map((id) => `#${id.slice(0, 6).toUpperCase()}`).join(", ")}.
      {!pathname.startsWith("/vendor-account/orders") && <Link href="/vendor-account/orders" className="underline">Open orders</Link>}
    </p>
  );
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      {chatNote}
      {waiting > 0 ? (
        <p role="status" className="flex flex-1 flex-wrap items-center gap-3 rounded-xl bg-sun p-3 font-semibold text-night">
          <span aria-hidden>🔔</span> {waiting === 1 ? "A new order is" : `${waiting} new orders are`} waiting for you to accept.
          {!pathname.startsWith("/vendor-account/orders") && (
            <Link href="/vendor-account/orders" className="underline">Open orders</Link>
          )}
        </p>
      ) : (
        <span className="text-sm text-mute">New orders are checked every {CHECK_SECONDS} seconds while this page is open.</span>
      )}
      {sound === "on" ? (
        <button onClick={mute} className="min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-paper">🔔 Sound on · Mute</button>
      ) : (
        <button onClick={enableSound} className="min-h-11 rounded-lg bg-night px-4 text-sm font-semibold text-cream hover:bg-night-2">
          {sound === "off" ? "🔕 Muted · Turn sound on" : "Turn on sound alerts"}
        </button>
      )}
    </div>
  );
}

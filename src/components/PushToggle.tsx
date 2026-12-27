"use client";

// "Turn on phone notifications" for this device. Shown in the shop account and on the shopper's Orders page.
// iPhones only allow it once Afta 10 is on the home screen, so they get that step first.
import { useCallback, useEffect, useState } from "react";

type State =
  | { s: "loading" | "hidden" | "unsupported" | "ios-install" | "denied" }
  | { s: "off" | "on"; devices: number; key: string };

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** "granted", "denied" or "prompt", from whichever source this browser has. */
async function permission(
  reg: ServiceWorkerRegistration | undefined,
): Promise<string> {
  if ("Notification" in window)
    return Notification.permission === "default"
      ? "prompt"
      : Notification.permission;
  try {
    return reg
      ? await reg.pushManager.permissionState({ userVisibleOnly: true })
      : "prompt";
  } catch {
    return "prompt";
  }
}

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

export function PushToggle({
  forShops = false,
  className = "",
}: {
  forShops?: boolean;
  className?: string;
}) {
  const [st, setSt] = useState<State>({ s: "loading" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const refresh = useCallback(async () => {
    // Chrome on Android has no window.Notification: permission is asked by pushManager.subscribe() itself.
    const supported = "serviceWorker" in navigator && "PushManager" in window;
    if (!supported)
      return setSt({
        s: isIos() && !standalone() ? "ios-install" : "unsupported",
      });
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    const res = await fetch(
      `/api/push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ""}`,
      { cache: "no-store" },
    ).catch(() => null);
    if (!res?.ok) return setSt({ s: "hidden" });
    const data = (await res.json()) as {
      enabled: boolean;
      publicKey: string | null;
      on: boolean;
      devices: number;
    };
    if (!data.enabled || !data.publicKey) return setSt({ s: "hidden" });
    if ((await permission(reg)) === "denied") return setSt({ s: "denied" });
    setSt({
      s: data.on ? "on" : "off",
      devices: data.devices,
      key: data.publicKey,
    });
  }, []);

  useEffect(() => {
    refresh().catch(() => setSt({ s: "hidden" }));
  }, [refresh]);

  async function turnOn(key: string) {
    setBusy(true);
    setMsg("");
    try {
      if (
        "Notification" in window &&
        (await Notification.requestPermission()) !== "granted"
      )
        return setSt({ s: "denied" });
      const reg = await navigator.serviceWorker.ready;
      let sub: PushSubscription;
      try {
        sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(key),
          }));
      } catch {
        if ((await permission(reg)) === "denied") return setSt({ s: "denied" });
        throw new Error(
          "Your browser couldn't turn on notifications. Check your connection and notification settings, then try again.",
        );
      }
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok)
        throw new Error(
          ((await res.json().catch(() => ({}))) as { error?: string }).error ??
            "",
        );
      setMsg("Notifications are on for this device.");
      await refresh();
    } catch (e) {
      setMsg(
        (e as Error).message || "That didn't work. Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function turnOff(all: boolean) {
    setBusy(true);
    setMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      await fetch("/api/push", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(all ? { all: true } : { endpoint: sub?.endpoint }),
      });
      await sub?.unsubscribe();
      setMsg(
        all
          ? "Notifications are off on all your devices."
          : "Notifications are off for this device.",
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (st.s === "loading" || st.s === "hidden" || st.s === "unsupported")
    return null;
  const what = forShops
    ? "new orders, cancellations and messages"
    : "when your order is accepted, ready or cancelled, and new messages";

  return (
    <section
      aria-label="Phone notifications"
      className={`rounded-xl border border-line bg-white p-4 ${className}`}
    >
      <p className="font-semibold">Phone notifications</p>
      {st.s === "ios-install" && (
        <p className="text-sm text-mute">
          On iPhone, add Afta 10 to your home screen first (Share button, then
          &quot;Add to Home Screen&quot;), open it from there, and turn
          notifications on here.
        </p>
      )}
      {st.s === "denied" && (
        <p className="text-sm text-mute">
          Notifications are blocked for Afta 10 on this device. To allow them,
          open your phone&apos;s or browser&apos;s settings, find Afta 10 (or
          this website) and allow notifications, then come back.
        </p>
      )}
      {(st.s === "off" || st.s === "on") && (
        <>
          <p className="mb-2 text-sm text-mute">
            {st.s === "on"
              ? `On for this device: you'll hear about ${what}, even when Afta 10 is closed.`
              : `Get a notification for ${what}, even when Afta 10 is closed.`}{" "}
            They show only the order number, never names or messages. Emails
            still come too.
          </p>
          <div className="flex flex-wrap gap-2">
            {st.s === "off" ? (
              <button
                disabled={busy}
                onClick={() => turnOn(st.key)}
                className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark disabled:opacity-60"
              >
                {busy ? "Turning on…" : "Turn on notifications"}
              </button>
            ) : (
              <button
                disabled={busy}
                onClick={() => turnOff(false)}
                className="min-h-11 rounded-lg border border-line bg-white px-4 font-semibold hover:bg-paper disabled:opacity-60"
              >
                Turn off on this device
              </button>
            )}
            {st.devices > (st.s === "on" ? 1 : 0) && (
              <button
                disabled={busy}
                onClick={() => turnOff(true)}
                className="min-h-11 rounded-lg px-3 text-sm font-semibold text-mute underline hover:text-ink"
              >
                Turn off on all my devices ({st.devices})
              </button>
            )}
          </div>
        </>
      )}
      {msg && (
        <p role="status" className="mt-2 text-sm font-semibold">
          {msg}
        </p>
      )}
    </section>
  );
}

"use client";

// The checklist's "order alerts" step: done if this account has phone notifications on (from the server), or if sound
// alerts are on on this device (remembered only in this browser, so only the shop's own phone can tell).
import { useEffect, useState } from "react";
import { SOUND_KEY } from "@/components/OrderAlert";

export function AlertsStep({
  phoneAlerts,
  label,
}: {
  phoneAlerts: boolean;
  label: string;
}) {
  const [sound, setSound] = useState(false);
  useEffect(() => {
    const check = () => setSound(localStorage.getItem(SOUND_KEY) === "on");
    check();
    window.addEventListener("storage", check);
    const t = setInterval(check, 2000);
    return () => {
      window.removeEventListener("storage", check);
      clearInterval(t);
    };
  }, []);
  const done = phoneAlerts || sound;
  return (
    <li className="flex items-start gap-3 py-2">
      <Tick done={done} />
      <span className={done ? "text-mute" : ""}>
        {label} <span className="text-sm text-mute">(recommended)</span>
        {!done && (
          <span className="block text-sm text-mute">
            Use &quot;Turn on sound alerts&quot; or phone notifications above,
            so you never miss an order.
          </span>
        )}
      </span>
    </li>
  );
}

export function Tick({ done }: { done: boolean }) {
  return (
    <span
      aria-label={done ? "Done" : "To do"}
      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${done ? "bg-ok text-white" : "border-2 border-line bg-white"}`}
    >
      {done ? "✓" : ""}
    </span>
  );
}

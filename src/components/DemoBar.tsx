"use client";

// Development helper: pretend it is a different time of night to test opening hours.
// Hidden when NEXT_PUBLIC_SHOW_DEMO_BAR is "false" (set that in production).
import { formatMinutes } from "@/lib/hours";
import { useStore } from "@/store/AppStore";

const TIMES = Array.from({ length: 37 }, (_, i) => 18 * 60 + i * 20).map((m) => m % 1440);

export function DemoBar() {
  const { state, patch, reset } = useStore();
  if (process.env.NEXT_PUBLIC_SHOW_DEMO_BAR === "false") return null;
  return (
    <div className="border-b border-sun/40 bg-cream text-sm text-ink">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1.5 sm:px-6">
        <strong>Test site</strong>
        <label className="flex items-center gap-2">
          Pretend the time is
          <select
            value={state.demoMinutes ?? "real"}
            onChange={(e) => patch({ demoMinutes: e.target.value === "real" ? null : Number(e.target.value) })}
            className="h-8 rounded-md border border-line bg-white px-2"
          >
            <option value="real">Real time</option>
            {TIMES.map((m) => (
              <option key={m} value={m}>
                {formatMinutes(m)}
              </option>
            ))}
          </select>
        </label>
        <span className="text-mute">Test site: sample shops, pretend payments. Accounts and photos reset from time to time, so please don&apos;t enter real personal details.</span>
        <button onClick={reset} className="ml-auto font-semibold text-night underline-offset-2 hover:underline">
          Reset demo
        </button>
      </div>
    </div>
  );
}

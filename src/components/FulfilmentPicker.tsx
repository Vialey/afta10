"use client";

import { useStore } from "@/store/AppStore";

export function FulfilmentPicker() {
  const { state, patch } = useStore();
  return (
    <div role="group" aria-label="Delivery or pickup" className="mb-4 flex overflow-hidden rounded-lg border border-line">
      {(["delivery", "pickup"] as const).map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => patch({ fulfilment: f })}
          aria-pressed={state.fulfilment === f}
          className={`min-h-11 flex-1 font-semibold ${state.fulfilment === f ? "bg-night text-cream" : "bg-white"}`}
        >
          {f === "delivery" ? "Delivery" : "Pickup"}
        </button>
      ))}
    </div>
  );
}

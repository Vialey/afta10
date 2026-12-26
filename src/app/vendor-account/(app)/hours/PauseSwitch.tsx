import { setPaused } from "./actions";

/** "Pause orders" / "Take orders again": one click, shown on the Hours and Orders pages. */
export function PauseSwitch({ paused }: { paused: boolean }) {
  return (
    <form action={setPaused} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${paused ? "border-red-200 bg-red-50" : "border-line bg-white"}`}>
      <input type="hidden" name="paused" value={paused ? "false" : "true"} />
      <p>
        {paused ? (
          <>
            <b className="text-red-800">Orders are paused.</b> Shoppers see “Not taking orders right now”.
          </>
        ) : (
          <>
            <b>Taking orders</b> during your opening hours. Too busy, or closing early? Pause new orders.
          </>
        )}
      </p>
      <button className={`min-h-11 rounded-lg px-4 font-semibold ${paused ? "bg-sun text-night hover:bg-sun-dark" : "border border-line hover:bg-paper"}`}>
        {paused ? "Take orders again" : "Pause orders"}
      </button>
    </form>
  );
}

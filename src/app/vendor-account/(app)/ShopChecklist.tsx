// "Getting started" for shops, at the top of the shop account until everything required is done. Every tick comes from
// what is saved (src/lib/shopChecklist.ts); the same rules feed the staff "Ready?" column.
import Link from "next/link";
import { checklistFor } from "@/lib/shopReadiness";
import { AlertsStep, Tick } from "./AlertsStep";

const DETAIL: Partial<Record<string, string>> = {
  approval:
    "We check every new shop before shoppers can see it. You can set everything else up while you wait.",
  products:
    "A product without a photo shows a drawing. Your own photo sells better.",
  hours:
    "Until you do, your shop shows as open 24 hours with delivery and pickup.",
  handover:
    "Shoppers see your fee for their area at checkout; your pickup spot only once you accept their order.",
};

export async function ShopChecklist({ shopId }: { shopId: string }) {
  const list = await checklistFor(shopId);
  if (!list) return null;
  const alerts = list.steps.find((s) => s.key === "alerts")!;
  const steps = list.steps.filter((s) => s.key !== "alerts");

  const body = (
    <ul className="divide-y divide-line">
      {steps.map((s) => (
        <li key={s.key} className="flex items-start gap-3 py-2">
          <Tick done={s.done} />
          <span className={s.done ? "text-mute" : ""}>
            {s.href && !s.done ? (
              <Link href={s.href} className="font-semibold underline">
                {s.label}
              </Link>
            ) : (
              s.label
            )}
            {!s.done && DETAIL[s.key] && (
              <span className="block text-sm text-mute">{DETAIL[s.key]}</span>
            )}
          </span>
        </li>
      ))}
      <AlertsStep phoneAlerts={alerts.done} label={alerts.label} />
    </ul>
  );

  if (list.ready)
    return (
      <details className="mb-6 rounded-xl border border-line bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold">
          <Tick done /> Your shop is ready for orders{" "}
          <span className="ml-auto text-sm font-normal underline">
            See checklist
          </span>
        </summary>
        <div className="border-t border-line px-4 pb-2">{body}</div>
      </details>
    );

  return (
    <section
      aria-labelledby="getting-started"
      className="mb-6 rounded-xl border-2 border-sun bg-white p-5"
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="getting-started" className="text-xl font-bold">
          Getting started
        </h2>
        <span className="text-sm font-semibold">
          {list.done} of {list.total} done
        </span>
      </div>
      <div
        className="mb-3 h-2 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={list.total}
        aria-valuenow={list.done}
      >
        <div
          className="h-full rounded-full bg-ok"
          style={{ width: `${(list.done / list.total) * 100}%` }}
        />
      </div>
      {body}
      <p className="mt-2 text-sm">
        New to Afta 10?{" "}
        <Link href="/help/shops" className="font-semibold underline">
          Read the shop guide
        </Link>{" "}
        (about 10 minutes).
      </p>
    </section>
  );
}

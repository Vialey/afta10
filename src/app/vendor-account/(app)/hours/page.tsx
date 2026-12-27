import { deliversToLabel, parseDeliveryPlan } from "@/lib/delivery";
import { availability, offersLabel, parseHours, shopSettings } from "@/lib/shopHours";
import { loadVendor } from "@/lib/vendor";
import { HoursForm } from "./HoursForm";
import { PauseSwitch } from "./PauseSwitch";

export const metadata = { title: "Hours & delivery" };

export default async function HoursPage() {
  const { profile } = await loadVendor();
  const now = availability(shopSettings(profile), new Date());
  const plan = parseDeliveryPlan(profile.deliveryPlan);
  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="mb-1 text-2xl font-extrabold">Hours &amp; delivery</h2>
      <p className="mb-4 text-mute">
        Shoppers see right now: <b className="text-ink">{now.label}</b> · {offersLabel(now.offers)}
        {profile.offersDelivery && <> · {deliversToLabel(plan)}</>}
      </p>
      <div className="mb-4">
        <PauseSwitch paused={profile.paused} />
      </div>
      <HoursForm hours={parseHours(profile.hours)} offersDelivery={profile.offersDelivery} offersPickup={profile.offersPickup} pickupSpot={profile.pickupSpot} deliveryPlan={plan} deliveryChosen={profile.deliveryPlan !== null} />
    </div>
  );
}

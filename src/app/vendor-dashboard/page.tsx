import { redirect } from "next/navigation";

// The old browser-only "demo order desk" was replaced by real orders in the vendor account.
export default function OldDemoDesk() {
  redirect("/vendor-account/orders");
}

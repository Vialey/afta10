// Turn phone notifications on or off for this device. Shoppers and shops only; tied to the current sign-in session.
import { NextResponse } from "next/server";
import { currentSessionHash, currentUser } from "@/lib/auth/session";
import { checkSubscription, deviceCount, isDeviceOn, pushEnabled, pushPublicKey, removeAllDevices, removeDevice, saveDevice } from "@/lib/push";
import { deviceLabel } from "@/lib/pushMessages";
import { hit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const no = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

async function who() {
  const user = await currentUser();
  if (!user || (user.role !== "customer" && user.role !== "vendor")) return null;
  return user;
}

/** Status for the button: whether notifications work here, the public key, and whether this device is on. */
export async function GET(req: Request) {
  const user = await who();
  if (!user) return no(401, "Sign in first.");
  const endpoint = new URL(req.url).searchParams.get("endpoint");
  return NextResponse.json(
    { enabled: pushEnabled(), publicKey: await pushPublicKey(), on: endpoint ? await isDeviceOn(user.id, endpoint) : false, devices: await deviceCount(user.id) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Turn on for this device. Body: the browser's subscription. */
export async function POST(req: Request) {
  const user = await who();
  const session = await currentSessionHash();
  if (!user || !session) return no(401, "Sign in first.");
  if (!(await pushPublicKey())) return no(503, "Phone notifications aren't available right now.");
  if (!(await hit("pushSubscribe", user.id)).ok) return no(429, "Too many tries. Please wait and try again.");
  const sub = checkSubscription(await req.json().catch(() => null));
  if (!sub) return no(400, "Your browser sent something unexpected. Try again.");
  await saveDevice(user.id, session, sub, deviceLabel(req.headers.get("user-agent") ?? ""));
  return NextResponse.json({ ok: true, devices: await deviceCount(user.id) });
}

/** Turn off: `{ endpoint }` for this device, or `{ all: true }` for every device. */
export async function DELETE(req: Request) {
  const user = await who();
  if (!user) return no(401, "Sign in first.");
  const body = (await req.json().catch(() => ({}))) as { endpoint?: unknown; all?: unknown };
  if (body.all === true) await removeAllDevices(user.id);
  else if (typeof body.endpoint === "string") await removeDevice(user.id, body.endpoint);
  else return no(400, "Nothing to turn off.");
  return NextResponse.json({ ok: true, devices: await deviceCount(user.id) });
}

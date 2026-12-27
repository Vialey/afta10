// The shop guide: how to run a shop on Afta 10, step by step, with pictures of the demo shop.
// Pictures: public/guide/*.webp, retaken with scripts/guide-screenshots.mjs (sizes in ./shots.json).
// Numbers (time limits, tries, sizes) come from the site's own settings, so the guide stays in step with the site.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PolicyPage } from "@/components/PolicyPage";
import {
  ACCEPT_WINDOW_MINUTES,
  CHAT_OPEN_HOURS_AFTER,
  MAX_HANDOFF_ATTEMPTS,
  MAX_MESSAGE_LENGTH,
  PICKUP_SPOT_MAX,
  VENDOR_REASONS,
} from "@/lib/orderFlow";
import { LATE_UNTIL_HOUR } from "@/lib/delivery";
import { MIN_RATINGS_TO_SHOW, RATE_WINDOW_DAYS } from "@/lib/ratingRules";
import { SUPPORT_EMAIL } from "@/lib/site";
import { MAX_UPLOAD_BYTES } from "@/lib/storage";
import { PrintButton } from "./PrintButton";
import shots from "./shots.json";

export const metadata = {
  title: "Shop guide",
  description:
    "How to run your shop on Afta 10: setting up, products, hours, taking orders, hand-off codes, chat and ratings.",
};

type ShotName = keyof typeof shots;

function Shot({
  name,
  alt,
  caption,
}: {
  name: ShotName;
  alt: string;
  caption?: ReactNode;
}) {
  const { width, height } = shots[name];
  return (
    <figure className="guide-shot my-2 w-full max-w-[360px] sm:w-[300px]">
      <Image
        src={`/guide/${name}.webp`}
        alt={alt}
        width={width}
        height={height}
        sizes="(max-width: 420px) 90vw, 360px"
        className="h-auto w-full rounded-xl border border-line bg-white shadow-sm"
      />
      {caption && (
        <figcaption className="mt-1.5 text-sm text-mute">{caption}</figcaption>
      )}
    </figure>
  );
}

/** Pictures side by side when there's room (and when printed). */
function Shots({ children }: { children: ReactNode }) {
  return (
    <div className="guide-shots flex flex-wrap items-start gap-4">
      {children}
    </div>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="ml-5 flex list-decimal flex-col gap-1.5 marker:font-bold marker:text-night">
      {children}
    </ol>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <p className="guide-tip rounded-xl border-l-4 border-sun bg-cream p-3 text-sm">
      <b>Tip: </b>
      {children}
    </p>
  );
}

export default function ShopGuidePage() {
  const mb = Math.round(MAX_UPLOAD_BYTES / 1024 / 1024);
  return (
    <PolicyPage
      draft={false}
      title="Shop guide"
      intro={
        <>
          <p>
            Everything you need to run your shop on Afta 10, step by step. The
            pictures show our demo shop, Jordan&apos;s Late Kitchen.
          </p>
          <div className="no-print mt-4">
            <PrintButton />
          </div>
        </>
      }
      sections={[
        {
          id: "joining",
          title: "1. Join Afta 10",
          body: (
            <>
              <Steps>
                <li>
                  Go to{" "}
                  <Link href="/vendor-account/signup" className="underline">
                    Sell on Afta 10
                  </Link>{" "}
                  and fill in the form.
                </li>
                <li>
                  Use your <b>full name exactly as on your ID or passport</b>.
                  It&apos;s needed for ID checks later and is never shown to
                  shoppers.
                </li>
                <li>
                  Your <b>street address stays private</b>. Shoppers only see
                  your town or district, for example &quot;Kingstown&quot;.
                </li>
                <li>Enter the 6-digit code we email you.</li>
                <li>
                  <b>Wait for approval.</b> Afta 10 checks every new shop before
                  shoppers can see it. You can add products while you wait.
                </li>
                <li>
                  Follow the <b>Getting started</b> checklist at the top of your
                  shop account. Each item ticks itself once it&apos;s saved; tap
                  one to go straight to it. When everything is done it says{" "}
                  <b>Your shop is ready for orders</b>. The Afta 10 team sees
                  the same list, so we know when to help.
                </li>
              </Steps>
              <Shots>
                <Shot
                  name="signup"
                  alt="The Sell on Afta 10 sign-up form"
                  caption="The sign-up form. Your business name is what shoppers see."
                />
                <Shot
                  name="checklist"
                  alt="The Getting started checklist with some items ticked"
                  caption="Getting started: what's done and what's left."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "look",
          title: "2. Make your shop look good",
          body: (
            <>
              <p>
                Open <b>Store look</b> in your shop account. Pick a colour for
                your banner and upload your <b>logo or a photo</b> of your shop.
              </p>
              <Shots>
                <Shot
                  name="store"
                  alt="The Store look page with colour choices and a banner preview"
                  caption="The preview shows how your banner and product cards will look."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "products",
          title: "3. Add your products",
          body: (
            <>
              <Steps>
                <li>
                  Open <b>Products</b>, then <b>Add a product</b>.
                </li>
                <li>
                  Write a clear name (&quot;Chicken roti, large&quot;), the
                  price in EC$, and pick a category.
                </li>
                <li>Add a photo: JPEG, PNG or WebP, up to {mb} MB.</li>
                <li>
                  Sizes, flavours or extras? Under <b>Choices</b>, add a group
                  like &quot;Size&quot; (pick one) or &quot;Extras&quot; (pick
                  any), with an extra price for each choice if it costs more.
                  Tick <b>Shopper must choose</b> for things like size. Untick{" "}
                  <b>In stock</b> on a single choice when it runs out. You see
                  the choices on every order.
                </li>
                <li>
                  When something sells out, tap <b>Mark sold out</b> under it in
                  your Products list; tap <b>Back in stock</b> when it&apos;s
                  back. Use <b>Edit</b> to change the price. <b>Remove</b> takes
                  a product off your shop.
                </li>
              </Steps>
              <Tip>
                Photos sell. Use daylight or a bright light, a plain background,
                and fill the frame with the food or item.
              </Tip>
              <Shots>
                <Shot
                  name="product-new"
                  alt="The Add a product form"
                  caption="Adding a product."
                />
                <Shot
                  name="product-choices"
                  alt="Choices for a roti: Size (Regular, Large +EC$5) and Extras"
                  caption="Choices: a size the shopper must pick, and optional extras."
                />
                <Shot
                  name="products"
                  alt="The product list with Edit and Remove buttons"
                  caption="Your product list. Shoppers see the same cards."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "hours",
          title: "4. Set your hours, delivery areas and pickup",
          body: (
            <>
              <p>
                Open <b>Hours &amp; delivery</b>:
              </p>
              <ul className="ml-5 flex list-disc flex-col gap-1.5">
                <li>
                  Choose <b>Open 24 hours</b>, or set times for each day.
                  Closing after midnight is fine. Shoppers can only order while
                  you&apos;re open (St. Vincent time).
                </li>
                <li>
                  Choose <b>Delivery</b> (you take the order to the shopper),{" "}
                  <b>Pickup</b> (the shopper collects from you), or both.
                </li>
                <li>
                  For delivery, choose <b>where you deliver</b>: everywhere for
                  one fee, or tick the areas you serve and set a fee for each
                  (enter 0 for free delivery). You can also set a{" "}
                  <b>smallest order</b> for delivery and an{" "}
                  <b>extra after midnight</b> (until {LATE_UNTIL_HOUR} a.m.).
                  The delivery fee is yours, and shoppers see it on your store
                  page and at checkout. Shoppers in other areas can still choose
                  pickup.
                </li>
                <li>
                  If you offer pickup, write a <b>pickup spot</b> (up to{" "}
                  {PICKUP_SPOT_MAX} characters), for example &quot;Front
                  counter, Middle Street. Ring the bell after 10 pm.&quot;
                  Shoppers only see it after you accept their order. It
                  doesn&apos;t need to be your home address, and phone numbers
                  aren&apos;t allowed.
                </li>
                <li>
                  Too busy, or closing early? Tap <b>Pause orders</b>. It&apos;s
                  also on your Orders tab. Remember to turn it back on.
                </li>
              </ul>
              <Shots>
                <Shot
                  name="hours"
                  alt="The Hours and delivery page"
                  caption="Your hours, and how shoppers get their order."
                />
                <Shot
                  name="delivery-areas"
                  alt="Choosing delivery areas with a fee for each"
                  caption="Tick the areas you deliver to and set a fee for each."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "alerts",
          title: "5. Never miss an order",
          body: (
            <>
              <p>
                You have <b>{ACCEPT_WINDOW_MINUTES} minutes</b> to accept each
                order, so make sure you hear about it:
              </p>
              <Steps>
                <li>
                  <b>Phone notifications (most important).</b> On the phone you
                  keep at the counter, open your shop account and tap{" "}
                  <b>Turn on notifications</b>, then <b>Allow</b>. You&apos;ll
                  get a notification even when Afta 10 is closed and the phone
                  is locked. Do this on every phone you use.
                </li>
                <li>
                  <b>iPhone:</b> first add Afta 10 to your home screen (Share,
                  then <b>Add to Home Screen</b>), open it from that icon, then
                  turn on notifications.
                </li>
                <li>
                  <b>Sound alerts:</b> while your shop account is open, tap{" "}
                  <b>Turn on sound alerts</b> once. New orders then chime until
                  you deal with them.
                </li>
                <li>
                  <b>Email:</b> every new order is also emailed to you.
                </li>
              </Steps>
              <Tip>
                Battery saver can delay notifications. Keep the counter phone
                charged, and check that Chrome is allowed to send notifications
                in your phone&apos;s settings.
              </Tip>
              <Shots>
                <Shot
                  name="alerts"
                  alt="Sound alerts button and the Phone notifications box"
                  caption="Both switches are at the top of your shop account."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "orders",
          title: "6. Handle an order",
          body: (
            <>
              <Steps>
                <li>
                  <b>Accept</b> within {ACCEPT_WINDOW_MINUTES} minutes, or the
                  order is cancelled automatically. Can&apos;t do it? Tap{" "}
                  <b>Decline</b> and choose a reason (
                  {VENDOR_REASONS.slice(0, 3)
                    .map((r) => `“${r}”`)
                    .join(", ")}
                  …).
                </li>
                <li>
                  Prepare the order, then tap <b>Ready for pickup</b> (or{" "}
                  <b>Ready: out for delivery</b>). The shopper is told straight
                  away.
                </li>
                <li>
                  At hand-off,{" "}
                  <b>ask the shopper for their 4-digit hand-off code</b>, type
                  it in and tap <b>Complete order</b>. Only hand over the order
                  once the code is accepted.
                </li>
              </Steps>
              <Shots>
                <Shot
                  name="order-new"
                  alt="A new order card with Accept and Decline buttons"
                  caption="A new order. The timer shows how long is left to accept."
                />
                <Shot
                  name="order-accepted"
                  alt="An accepted order with the Ready for pickup button"
                  caption="After accepting: prepare it, then tap Ready."
                />
                <Shot
                  name="handoff-code"
                  alt="The shopper's hand-off code shown on their phone"
                  caption="What the shopper sees on their phone: their hand-off code."
                />
                <Shot
                  name="order-complete"
                  alt="Entering the hand-off code to complete the order"
                  caption="Type the shopper's code and tap Complete order."
                />
              </Shots>
              <Tip>
                After {MAX_HANDOFF_ATTEMPTS} wrong codes the order locks and
                Afta 10 staff are alerted. If something goes wrong at hand-off,
                tap <b>Can&apos;t finish this order?</b> and give a reason.
              </Tip>
              <p>
                For deliveries, you see the delivery address only while the
                order is being prepared or delivered. You always see the
                shopper&apos;s first name and order number.
              </p>
            </>
          ),
        },
        {
          id: "chat",
          title: "7. Chat with shoppers",
          body: (
            <>
              <p>
                Each order has its own chat (<b>Chat with…</b> on the order).
                Use it for questions like &quot;extra spicy?&quot; or
                &quot;I&apos;m outside&quot;.
              </p>
              <ul className="ml-5 flex list-disc flex-col gap-1.5">
                <li>
                  Be polite and keep it about the order. Messages are up to{" "}
                  {MAX_MESSAGE_LENGTH} characters.
                </li>
                <li>
                  <b>Keep all contact on Afta 10.</b> Phone numbers, emails and
                  links are hidden automatically. Deals made outside Afta 10
                  aren&apos;t protected.
                </li>
                <li>Afta 10 staff can read chats to keep everyone safe.</li>
                <li>
                  The chat closes {CHAT_OPEN_HOURS_AFTER} hours after the order
                  is finished.
                </li>
              </ul>
              <Shots>
                <Shot
                  name="chat"
                  alt="An order chat between the shop and a shopper"
                  caption="An order chat, as the shop sees it."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "ratings",
          title: "8. Ratings and your sales",
          body: (
            <>
              <p>
                After a finished order, the shopper can rate your shop from 1 to
                5 stars and leave a note (they can change it for{" "}
                {RATE_WINDOW_DAYS} days). Shoppers see your stars once you have{" "}
                {MIN_RATINGS_TO_SHOW} ratings; until then you show as &quot;New
                shop&quot;. Notes are only shown to you and Afta 10 staff, under{" "}
                <b>Ratings</b>.
              </p>
              <p>
                Your <b>Sales dashboard</b> shows orders and takings for any
                dates you choose, your busiest times of night, and your top
                products.
              </p>
              <Shots>
                <Shot
                  name="dashboard"
                  alt="The sales dashboard with totals and a daily chart"
                  caption="The sales dashboard."
                />
              </Shots>
            </>
          ),
        },
        {
          id: "privacy",
          title: "9. What shoppers see, and what you see",
          body: (
            <ul className="ml-5 flex list-disc flex-col gap-1.5">
              <li>
                <b>Shoppers see:</b> your business name, town or district, logo,
                hours, products and star rating. Never your legal name, date of
                birth, street address or email.
              </li>
              <li>
                <b>You see:</b> the shopper&apos;s first name and order number,
                and for deliveries the address while the order is in progress.
              </li>
              <li>
                <b>Payments:</b> while Afta 10 is being tested, payments are
                pretend: no money is taken from shoppers or paid to you yet.
                We&apos;ll explain how payments work before they start.
              </li>
            </ul>
          ),
        },
        {
          id: "help",
          title: "10. Getting help",
          body: (
            <p>
              Questions, problems or ideas? Email{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold underline"
              >
                {SUPPORT_EMAIL}
              </a>
              . See also the{" "}
              <Link href="/help#shops" className="underline">
                Help centre
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}

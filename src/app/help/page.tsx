import Link from "next/link";
import { PolicyPage, QA } from "@/components/PolicyPage";
import { SERVICE_FEE_RATE } from "@/lib/fees";
import {
  ACCEPT_WINDOW_MINUTES,
  CHAT_OPEN_HOURS_AFTER,
  MAX_HANDOFF_ATTEMPTS,
} from "@/lib/orderFlow";
import { MIN_RATINGS_TO_SHOW, RATE_WINDOW_DAYS } from "@/lib/ratingRules";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = {
  title: "Help centre",
  description:
    "How ordering, hand-off codes, chat and shop accounts work on Afta 10.",
};

export default function HelpPage() {
  return (
    <PolicyPage
      title="Help centre"
      intro={
        <p>
          Quick answers about ordering, picking up and delivery, and running a
          shop on Afta 10.
        </p>
      }
      sections={[
        {
          id: "shoppers",
          title: "Ordering",
          body: (
            <>
              <QA q="How do I order?">
                <p>
                  Create a free account, add items to your cart, choose delivery
                  or pickup, and place your order. You can order from up to 5
                  shops at once; each shop gets its own order.
                </p>
              </QA>
              <QA q="What happens after I order?">
                <p>
                  The shop has {ACCEPT_WINDOW_MINUTES} minutes to accept. If it
                  doesn&apos;t, the order is cancelled automatically and you
                  aren&apos;t charged. You get an email when the shop accepts,
                  when your order is ready or on the way, and if it&apos;s
                  cancelled. Your order page also updates by itself.
                </p>
              </QA>
              <QA q="What does it cost?">
                <p>
                  You pay the shop&apos;s prices, plus a service fee of{" "}
                  {Math.round(SERVICE_FEE_RATE * 100)}% of the items. Each shop
                  sets its own delivery fee, which can depend on your area and
                  can be a little more after midnight; the shop&apos;s page
                  lists its fees. Pickup has no delivery fee. You see the exact
                  total for your address before you order.
                </p>
              </QA>
              <QA q="Why can't I order from a shop right now?">
                <p>
                  Each shop sets its own hours, and can pause orders when
                  it&apos;s busy. Closed or paused shops show &quot;Shop closed
                  now&quot; and the time they open next. Some shops only do
                  pickup or only delivery, deliver only to some areas, or need a
                  minimum order for delivery; the shop&apos;s page says which.
                  For pickup orders, the shop&apos;s pickup spot appears on your
                  order page once the shop accepts.
                </p>
              </QA>
              <QA q="Can I cancel?">
                <p>
                  Yes, from your order page, until the shop accepts. After that,
                  message the shop in the order chat, or contact us.
                </p>
              </QA>
              <QA q="How do I choose a size or extras?">
                <p>
                  If a product has choices, its button says{" "}
                  <b>Choose options</b>. Pick what you want and the price
                  updates before you add it. The same item with different
                  choices sits on its own line in your cart, and the shop sees
                  your choices on the order.
                </p>
              </QA>
              <QA q="How do I order the same thing again?">
                <p>
                  Open the finished order from Orders and tap <b>Order again</b>
                  . The items go back in your cart at today&apos;s prices, so
                  you can check everything before ordering. Anything sold out or
                  no longer sold is left out, and the page tells you which.
                </p>
              </QA>
              <QA q="Is payment real?">
                <p>
                  Not yet. While Afta 10 is being tested, payments are pretend
                  and no money is taken. Real payments will be added before
                  launch.
                </p>
              </QA>
            </>
          ),
        },
        {
          id: "handoff",
          title: "Your hand-off code",
          body: (
            <>
              <QA q="What is the hand-off code?">
                <p>
                  Every order has a 4-digit code on your order page. Give it to
                  the shop or driver only when you receive your order: it proves
                  it&apos;s really you, and it&apos;s how the shop marks the
                  order complete.
                </p>
              </QA>
              <QA q="Someone asked for my code before I got my order. What do I do?">
                <p>
                  Don&apos;t share it. Nobody from Afta 10 will ever ask for
                  your code. Only give it in person, at hand-off.
                </p>
              </QA>
              <QA q="The shop says the code doesn't work.">
                <p>
                  Check the number on your order page together. After{" "}
                  {MAX_HANDOFF_ATTEMPTS} wrong tries the order is locked for
                  safety; contact us and we&apos;ll sort it out.
                </p>
              </QA>
            </>
          ),
        },
        {
          id: "chat",
          title: "Order chat",
          body: (
            <>
              <QA q="How do I talk to the shop?">
                <p>
                  Open your order and use &quot;Chat with the shop&quot;. Only
                  you and that shop can write in it.
                </p>
              </QA>
              <QA q="Why are some words shown as [hidden]?">
                <p>
                  Phone numbers, emails, links and invitations to talk elsewhere
                  are hidden automatically, for both shoppers and shops. Keeping
                  contact on Afta 10 protects you: deals made outside Afta 10
                  lose our help if something goes wrong.
                </p>
              </QA>
              <QA q="Can anyone else read the chat?">
                <p>
                  Afta 10 staff can read order chats to keep people safe and to
                  sort out problems. See the{" "}
                  <Link href="/privacy#who-sees" className="underline">
                    Privacy notice
                  </Link>
                  . The chat closes {CHAT_OPEN_HOURS_AFTER} hours after the
                  order is finished, but you can still read it.
                </p>
              </QA>
              <QA q="Can I get Afta 10 as an app?">
                <p>
                  Yes, for free and without an app store. On Android, open Afta
                  10 in Chrome and tap &quot;Install app&quot; on your Orders
                  page, or use the browser menu and choose &quot;Add to Home
                  screen&quot;. On iPhone, open Afta 10 in Safari, tap the Share
                  button, then &quot;Add to Home Screen&quot;. It opens full
                  screen from your home screen and always shows the latest
                  prices and orders. You still need an internet connection.
                </p>
              </QA>
              <QA q="Can I get notifications about my order?">
                <p>
                  Yes. On your Orders page, tap &quot;Turn on
                  notifications&quot;. You&apos;ll hear when your order is
                  accepted, ready or cancelled, and when the shop messages you.
                  They show only the order number. On iPhone, add Afta 10 to
                  your home screen first. You can turn them off on one device or
                  all of them.
                </p>
              </QA>
              <QA q="How do ratings work?">
                <p>
                  After an order is completed, its page asks you to rate the
                  shop from 1 to 5 stars, with an optional note. You can change
                  it for {RATE_WINDOW_DAYS} days. Other shoppers see only the
                  shop&apos;s average stars, once it has {MIN_RATINGS_TO_SHOW}{" "}
                  ratings. Your note goes only to the shop and Afta 10.
                </p>
              </QA>
            </>
          ),
        },
        {
          id: "safety",
          title: "Staying safe",
          body: (
            <ul className="list-disc pl-6">
              <li>
                Meet in a well-lit, public place for pickups, or at your door
                for deliveries.
              </li>
              <li>
                Only give your hand-off code when you have your order in hand.
              </li>
              <li>
                Keep all contact in the order chat. Don&apos;t move to WhatsApp,
                calls or cash deals arranged privately.
              </li>
              <li>
                If something feels wrong, don&apos;t go ahead. Contact us, and
                in an emergency call the police on 999 or 911.
              </li>
            </ul>
          ),
        },
        {
          id: "shops",
          title: "For shops",
          body: (
            <>
              <p>
                New to Afta 10? Read the step-by-step{" "}
                <Link href="/help/shops" className="font-semibold underline">
                  Shop guide
                </Link>
                , with pictures. You can print it or save it as a PDF.
              </p>
              <QA q="How do I start selling?">
                <p>
                  Use{" "}
                  <Link href="/vendor-account/signup" className="underline">
                    Sell on Afta 10
                  </Link>{" "}
                  to create a shop account. Afta 10 checks every new shop before
                  it appears to shoppers.
                </p>
                <p>
                  Your shop account then shows a <b>Getting started</b>{" "}
                  checklist: confirm your email, get approved, add your logo, at
                  least 3 products with your own photos and your hours, choose
                  your delivery areas or pickup spot, and turn on order alerts.
                  Each item ticks itself once it&apos;s saved, and the Afta 10
                  team sees the same list.
                </p>
              </QA>
              <QA q="How do I set my hours?">
                <p>
                  In your shop account, open &quot;Hours &amp; delivery&quot;.
                  Choose open 24 hours, or set times for each day (closing after
                  midnight is fine), and whether you do delivery, pickup or
                  both. For delivery, choose the areas you deliver to and your
                  fee for each (or one fee everywhere), plus an optional minimum
                  order and after-midnight extra. The delivery fee is yours. If
                  you do pickup, write a pickup spot: shoppers see it only after
                  you accept their order, and it needn&apos;t be your home
                  address. Use &quot;Pause orders&quot; when you&apos;re too
                  busy.
                </p>
              </QA>
              <QA q="How will I know about new orders?">
                <p>
                  You get an email for every new order. While your shop account
                  is open in a browser, new orders also chime, flash the tab and
                  show a badge: tap &quot;Turn on sound alerts&quot; once on
                  each device. Accept or decline within {ACCEPT_WINDOW_MINUTES}{" "}
                  minutes, or the order is cancelled automatically.
                </p>
                <p>
                  For alerts even when Afta 10 is closed, tap &quot;Turn on
                  notifications&quot; in your shop account on your phone. On
                  iPhone, add Afta 10 to your home screen first. Notifications
                  can arrive late if a phone is off or saving battery, so the
                  email still comes too.
                </p>
              </QA>
              <QA q="How do I complete an order?">
                <p>
                  Mark it ready, then at hand-off ask the shopper for their
                  4-digit code and enter it. A correct code completes the order.
                </p>
              </QA>
              <QA q="What can I see about shoppers?">
                <p>
                  Their first name and order. For deliveries, you see the
                  address only while you&apos;re preparing or delivering the
                  order.
                </p>
              </QA>
              <QA q="Where do I see my ratings?">
                <p>
                  In your shop account, open &quot;Ratings&quot;: your average,
                  how many of each star, and shoppers&apos; notes. Shoppers see
                  your stars once you have {MIN_RATINGS_TO_SHOW} ratings. Afta
                  10 may hide a rating that is abusive or clearly unfair.
                </p>
              </QA>
            </>
          ),
        },
        {
          id: "contact",
          title: "Contact us",
          body: (
            <p>
              Email{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold underline"
              >
                {SUPPORT_EMAIL}
              </a>{" "}
              with your order number (for example #4538A9). Never send your
              password or hand-off code.
            </p>
          ),
        },
      ]}
    />
  );
}

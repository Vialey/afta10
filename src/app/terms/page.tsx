import Link from "next/link";
import { PolicyPage } from "@/components/PolicyPage";
import { ACCEPT_WINDOW_MINUTES } from "@/lib/orderFlow";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Terms of use (draft)", description: "The draft rules for shoppers and shops using Afta 10." };

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of use"
      intro={<p>The rules for using Afta 10, in plain words. By creating an account you agree to them.</p>}
      sections={[
        {
          id: "what",
          title: "1. What Afta 10 is",
          body: (
            <>
              <p>
                Afta 10 is an online marketplace in St. Vincent and the Grenadines. Independent shops (&quot;shops&quot;) list their goods, and customers (&quot;shoppers&quot;)
                order from them. Each shop sells its own goods and is responsible for them; Afta 10 runs the website that connects you.
              </p>
            </>
          ),
        },
        {
          id: "accounts",
          title: "2. Your account",
          body: (
            <ul className="list-disc pl-6">
              <li>You must be at least 18 to open a shop account, and old enough to make purchases under the law to order.</li>
              <li>Use your real name and an email address you can check. One email address is one account.</li>
              <li>Keep your password private. You&apos;re responsible for what happens in your account; tell us straight away if you think someone else has used it.</li>
              <li>You can ask us to close your account at any time.</li>
            </ul>
          ),
        },
        {
          id: "orders",
          title: "3. Orders",
          body: (
            <ul className="list-disc pl-6">
              <li>When you place an order, you&apos;re making an offer to buy from that shop. The order is agreed when the shop accepts it.</li>
              <li>Shops have {ACCEPT_WINDOW_MINUTES} minutes to accept. If they don&apos;t, the order is cancelled automatically.</li>
              <li>You can cancel until the shop accepts. After that, the shop or Afta 10 can cancel with a reason that you&apos;ll see.</li>
              <li>Each order has a hand-off code. Give it only when you receive your order; giving it confirms you got it.</li>
              <li>Prices and fees are shown before you order. The shop is responsible for the goods matching their description.</li>
            </ul>
          ),
        },
        {
          id: "payments",
          title: "4. Payments",
          body: (
            <p>
              While Afta 10 is being tested, payments are pretend and no money is taken or paid out. This section will be completed when real payments are added, and will explain how
              you pay, refunds, and how shops are paid.
            </p>
          ),
        },
        {
          id: "shops",
          title: "5. Rules for shops",
          body: (
            <ul className="list-disc pl-6">
              <li>Afta 10 checks every new shop before it&apos;s shown, and may ask for proof of identity or business registration.</li>
              <li>List only goods you&apos;re allowed to sell, with honest descriptions, photos and prices. No illegal, stolen, dangerous or age-restricted goods unless the law allows it and Afta 10 has agreed.</li>
              <li>Keep your hours and delivery or pickup options up to date, and accept or decline orders promptly.</li>
              <li>Prepare orders safely and hygienically, and hand them over only with the correct hand-off code.</li>
              <li>Use shoppers&apos; details only to complete their order. Don&apos;t contact them outside Afta 10.</li>
              <li>You&apos;re responsible for your own licences and taxes.</li>
            </ul>
          ),
        },
        {
          id: "conduct",
          title: "6. Keep it on Afta 10, and be respectful",
          body: (
            <ul className="list-disc pl-6">
              <li>Keep all contact about orders in the order chat. Don&apos;t arrange deals, payments or contact outside Afta 10. Contact details in chat are hidden automatically.</li>
              <li>No threats, harassment, hate, scams or misleading messages, including in ratings. Rate only orders you really received.</li>
              <li>Don&apos;t try to break, overload or misuse the website, or use other people&apos;s accounts.</li>
            </ul>
          ),
        },
        {
          id: "our-role",
          title: "7. What Afta 10 may do",
          body: (
            <ul className="list-disc pl-6">
              <li>Hide or remove listings, cancel orders, and pause, block or close accounts that break these rules or put people at risk.</li>
              <li>Read order chats to keep people safe and sort out problems (see the <Link href="/privacy" className="underline">Privacy notice</Link>).</li>
              <li>Hide ratings that are abusive, clearly unfair or not about a real order. Hidden ratings don&apos;t count in a shop&apos;s stars.</li>
              <li>Change the website and these terms. If we make important changes, we&apos;ll tell you before they apply.</li>
            </ul>
          ),
        },
        {
          id: "problems",
          title: "8. When something goes wrong",
          body: (
            <>
              <p>
                Contact us at <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a> with your order number and we&apos;ll help sort it out with the shop. Nothing
                in these terms takes away rights you have under the law of St. Vincent and the Grenadines.
              </p>
              <p>
                Afta 10 works to keep the website running and safe but can&apos;t promise it will always be available or error-free. To the extent the law allows, Afta 10 is not
                responsible for the goods shops sell, or for losses caused by deals made outside Afta 10.
              </p>
            </>
          ),
        },
        {
          id: "law",
          title: "9. Law",
          body: <p>These terms are governed by the laws of St. Vincent and the Grenadines.</p>,
        },
      ]}
    />
  );
}

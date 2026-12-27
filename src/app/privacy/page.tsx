import { PolicyPage } from "@/components/PolicyPage";
import { CHAT_OPEN_HOURS_AFTER } from "@/lib/orderFlow";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Privacy notice (draft)", description: "What information Afta 10 keeps, who can see it, and your choices." };

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy notice"
      intro={<p>What information Afta 10 keeps about you, why, who can see it, and what you can ask us to do.</p>}
      sections={[
        {
          id: "what-we-keep",
          title: "What we keep",
          body: (
            <>
              <p><b>Shoppers:</b> your name, email address, phone number, saved delivery addresses, your orders and order chats, and the ratings you give.</p>
              <p>
                <b>Shops:</b> the owner&apos;s legal name, date of birth and email address, the business name, street address and area, listings and photos, hours and pickup spot, orders and order
                chats.
              </p>
              <p>
                <b>Everyone:</b> sign-in records (so you stay signed in, and to stop break-ins) and a record of actions Afta 10 staff take on accounts and orders.
                If you turn on phone notifications, we keep your browser&apos;s delivery address for them until you turn them off or sign out on that device;
                notifications show only an order number. To stop break-in attempts and floods of requests, we count requests per connection for up to a day, storing the connection address only in scrambled
                form. Searches that find nothing in real shops are counted (only the words and the time, never who searched), so we know which shops to bring on.
              </p>
              <p>
                <b>We never keep card numbers.</b> Passwords are stored scrambled (hashed), so nobody at Afta 10 can read them.
              </p>
            </>
          ),
        },
        {
          id: "why",
          title: "Why we use it",
          body: (
            <ul className="list-disc pl-6">
              <li>To run your account and get orders from the shop to you.</li>
              <li>To send emails about your account and orders (codes, order updates). We don&apos;t send marketing emails.</li>
              <li>To keep people safe, prevent fraud, and sort out problems.</li>
              <li>To keep records we need by law, such as for accounts and tax.</li>
            </ul>
          ),
        },
        {
          id: "who-sees",
          title: "Who can see what",
          body: (
            <ul className="list-disc pl-6">
              <li><b>Shops</b> see a shopper&apos;s first name and order. For deliveries, the shop sees the delivery address only while it&apos;s preparing or delivering the order.</li>
              <li><b>Shoppers</b> see the shop&apos;s business name, area, listings and hours. A shop owner&apos;s legal name, date of birth and street address are never shown publicly. Shops&apos; average stars are public; a rating&apos;s note is seen only by that shop and Afta 10 staff, with your first name and order number. A shop&apos;s own pickup directions are shown only to a shopper whose pickup order the shop has accepted, until it&apos;s collected.</li>
              <li>
                <b>Order chats</b> are between the shopper and the shop. Contact details are hidden automatically. <b>Afta 10 staff can read order chats</b>, including the original
                text of hidden messages, to keep people safe and to sort out problems. Chats close {CHAT_OPEN_HOURS_AFTER} hours after the order is finished.
              </li>
              <li><b>Afta 10 staff</b> can see account and order details to run the service. Each staff member only gets the access their job needs, and their actions are recorded.</li>
              <li>We don&apos;t sell your information, and we don&apos;t share it for advertising.</li>
              <li>We may share information with the police or courts when the law requires it, or to protect someone from harm.</li>
            </ul>
          ),
        },
        {
          id: "services",
          title: "Services that help us run Afta 10",
          body: (
            <>
              <p>
                We use trusted companies to host the website and store its information (Vercel and Turso), store photos (Vercel), and send emails (Resend). They only handle your
                information to provide these services to us. Some of them store information on servers outside St. Vincent and the Grenadines, such as in the United States.
              </p>
              <p>
                Your browser stores your cart, recent searches and alert-sound setting on your own device, plus a sign-in cookie that lasts up to 30 days. We don&apos;t use advertising
                or tracking cookies.
              </p>
            </>
          ),
        },
        {
          id: "how-long",
          title: "How long we keep it",
          body: (
            <p>
              We keep your account information while your account is open. Order records are kept for as long as the law requires for accounts and tax, even after an account is
              closed. The final version of this notice will give exact periods.
            </p>
          ),
        },
        {
          id: "your-choices",
          title: "Your choices",
          body: (
            <>
              <p>You can update your name, phone number and addresses in your account at any time. You can also ask us to:</p>
              <ul className="list-disc pl-6">
                <li>send you a copy of the information we hold about you;</li>
                <li>correct something that&apos;s wrong;</li>
                <li>close your account and delete what we don&apos;t need to keep by law.</li>
              </ul>
              <p>
                Email <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{SUPPORT_EMAIL}</a> from the email address on your account. We&apos;ll reply within 30 days.
              </p>
            </>
          ),
        },
        {
          id: "safety",
          title: "Keeping it safe",
          body: (
            <p>
              Information is sent over secure (HTTPS) connections, passwords are hashed, accounts lock after repeated wrong passwords, and staff access is limited and recorded. No
              system is perfect: if we learn of a problem that affects your information, we&apos;ll tell you.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to this notice",
          body: <p>We&apos;ll update this notice as Afta 10 grows, for example when real payments are added. If we make important changes, we&apos;ll tell you first.</p>,
        },
      ]}
    />
  );
}

// PRETEND providers for development. They behave like real ones (delays, failures)
// but charge nothing, check nothing and send nothing.
import type { CardInput, ChargeResult, KycInput, KycProvider, KycResult, PaymentProvider, SavedCard, SmsProvider } from "./types";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Only these test numbers are accepted, so nobody can type a real card into the public demo.
export const TEST_CARDS = ["4242424242424242", "5555555555554444", "4000000000000002"];

const id = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;

export class MockPaymentProvider implements PaymentProvider {
  async saveCard(input: CardInput): Promise<SavedCard> {
    await wait(700);
    const digits = input.number.replace(/\D/g, "");
    if (digits.length < 15 || digits.length > 19) throw new Error("Card number looks wrong.");
    const m = /^(\d{2})\/(\d{2})$/.exec(input.expiry.trim());
    if (!m) throw new Error("Expiry should look like 08/28.");
    if (!/^\d{3,4}$/.test(input.cvc)) throw new Error("CVC is 3 or 4 digits.");
    if (!TEST_CARDS.includes(digits)) throw new Error("This demo only takes the test card 4242 4242 4242 4242. Never type a real card here.");
    if (digits === "4000000000000002") throw new Error("The bank declined this card.");
    return {
      token: id("card"),
      brand: digits.startsWith("4") ? "Visa" : digits.startsWith("5") ? "Mastercard" : "Card",
      last4: digits.slice(-4),
      expMonth: Number(m[1]),
      expYear: 2000 + Number(m[2]),
      cardholderName: input.cardholderName.trim(),
    };
  }

  async charge(_cardToken: string, amountCents: number): Promise<ChargeResult> {
    await wait(900);
    if (amountCents <= 0) return { id: id("ch"), status: "failed", failureReason: "Amount must be above zero." };
    return { id: id("ch"), status: "succeeded" };
  }

  async refund(): Promise<{ status: "succeeded" | "failed" }> {
    await wait(500);
    return { status: "succeeded" };
  }
}

export class MockKycProvider implements KycProvider {
  async startCheck(input: KycInput): Promise<KycResult> {
    await wait(1500);
    const name = input.nameOnId.trim();
    if (name.split(/\s+/).length < 2) {
      return { checkId: id("kyc"), status: "rejected", nameOnId: name, reason: "Full name on the ID could not be read." };
    }
    return { checkId: id("kyc"), status: "verified", nameOnId: name };
  }
}

export class MockSmsProvider implements SmsProvider {
  async sendCode(): Promise<void> {
    await wait(400);
  }
  /** Any 6 digits pass in development. */
  async verifyCode(_phone: string, code: string): Promise<boolean> {
    await wait(400);
    return /^\d{6}$/.test(code);
  }
}

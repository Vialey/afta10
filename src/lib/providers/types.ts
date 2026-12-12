// Outside services sit behind these interfaces. The real providers are NOT chosen yet
// (see docs/DECISIONS.md), so the app uses the mock versions in ./mock.ts.
// When a provider is chosen, write a new class that implements the same interface
// and switch it in ./index.ts. Nothing else in the app should need to change.
//
// Rule: card numbers and ID photos are handled by the provider and never stored by Afta 10.

export interface SavedCard {
  token: string; // provider's reference to the card
  brand: "Visa" | "Mastercard" | "Card";
  last4: string;
  expMonth: number;
  expYear: number;
  cardholderName: string;
}

export interface CardInput {
  number: string;
  expiry: string; // MM/YY
  cvc: string;
  cardholderName: string;
}

export interface ChargeResult {
  id: string;
  status: "succeeded" | "failed";
  failureReason?: string;
}

export interface PaymentProvider {
  /** In production the provider's own hosted form collects the card; we only receive the token. */
  saveCard(input: CardInput): Promise<SavedCard>;
  charge(cardToken: string, amountCents: number, reference: string): Promise<ChargeResult>;
  refund(chargeId: string, amountCents: number): Promise<{ status: "succeeded" | "failed" }>;
}

export type IdType = "national_id" | "drivers_licence" | "passport";

export interface KycInput {
  idType: IdType;
  nameOnId: string;
  idPhoto: File | Blob;
  selfie: File | Blob;
}

export interface KycResult {
  checkId: string;
  status: "verified" | "rejected" | "needs_review";
  nameOnId: string;
  reason?: string;
}

export interface KycProvider {
  startCheck(input: KycInput): Promise<KycResult>;
}

export interface SmsProvider {
  sendCode(phone: string): Promise<void>;
  verifyCode(phone: string, code: string): Promise<boolean>;
}

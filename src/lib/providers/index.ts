// Swap the mock classes for real ones here once providers are chosen.
import { MockKycProvider, MockPaymentProvider, MockSmsProvider } from "./mock";
import type { KycProvider, PaymentProvider, SmsProvider } from "./types";

export const payments: PaymentProvider = new MockPaymentProvider();
export const kyc: KycProvider = new MockKycProvider();
export const sms: SmsProvider = new MockSmsProvider();

/** The name on the ID must match the name on the card (case and extra spaces ignored). */
export const namesMatch = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

export type * from "./types";

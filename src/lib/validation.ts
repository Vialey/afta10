// Checks for sign-up and product forms. Pure functions so they can be tested.
import { CATEGORIES } from "./data";
import { isSwatchKey } from "./palette";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Age in whole years on `today` (YYYY-MM-DD). */
export function ageOn(dob: string, today: string): number {
  const [by, bm, bd] = dob.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

export interface VendorSignup {
  email: string;
  password: string;
  legalName: string;
  dateOfBirth: string;
  businessName: string;
  addressLine: string;
  area: string;
  agree: boolean;
}

export function checkVendorSignup(v: VendorSignup, today: string): Partial<Record<keyof VendorSignup, string>> {
  const e: Partial<Record<keyof VendorSignup, string>> = {};
  if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  const parts = v.legalName.trim().split(/\s+/);
  if (parts.length < 2 || v.legalName.trim().length < 4) e.legalName = "Enter your full name exactly as on your ID or passport.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dateOfBirth) || Number.isNaN(Date.parse(v.dateOfBirth))) e.dateOfBirth = "Enter your date of birth.";
  else if (ageOn(v.dateOfBirth, today) < 18) e.dateOfBirth = "You must be 18 or older to sell on Afta 10.";
  else if (ageOn(v.dateOfBirth, today) > 110) e.dateOfBirth = "Check your date of birth.";
  if (v.businessName.trim().length < 2) e.businessName = "Enter your business name.";
  if (v.addressLine.trim().length < 5) e.addressLine = "Enter the street address where the business operates.";
  if (v.area.trim().length < 2) e.area = "Enter the town or district.";
  if (!v.agree) e.agree = "You need to agree to the vendor terms.";
  return e;
}

export interface ProductInput {
  name: string;
  description: string;
  category: string;
  price: string;
  color: string;
}

export function checkProduct(p: ProductInput): { errors: Partial<Record<keyof ProductInput, string>>; priceCents: number } {
  const errors: Partial<Record<keyof ProductInput, string>> = {};
  if (p.name.trim().length < 2 || p.name.length > 80) errors.name = "Give the product a name (up to 80 characters).";
  if (p.description.length > 400) errors.description = "Keep the description under 400 characters.";
  if (!CATEGORIES.some((c) => c.slug === p.category)) errors.category = "Choose a category.";
  const price = Number(p.price.replace(/[^0-9.]/g, ""));
  const priceCents = Math.round(price * 100);
  if (!p.price.trim() || !Number.isFinite(price) || priceCents < 50 || priceCents > 1_000_000) errors.price = "Enter a price between EC$ 0.50 and EC$ 10,000.";
  if (p.color && p.color !== "store" && !isSwatchKey(p.color)) errors.color = "Choose a colour from the list.";
  return { errors, priceCents };
}

// Email goes through this interface, so the service can change without touching the rest of the app.
//
// - Resend (real email): used on the live site once EMAIL_PROVIDER=resend and RESEND_API_KEY are set in Vercel.
// - Console (no email sent): used everywhere else, including preview links, which must never email real people.
import { isVercelPreview, realEmailEnabled } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

/** Thrown when the email service refuses or cannot be reached. Carries only a short reason, never the message. */
export class EmailSendError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "EmailSendError";
  }
}

/** "jordan@example.com" becomes "j***@example.com", so logs never hold a full address. */
export const maskEmail = (address: string) => {
  const [name, domain] = address.split("@");
  return domain ? `${name.slice(0, 1)}***@${domain}` : "***";
};

class ConsoleEmailProvider implements EmailProvider {
  async send({ to, subject, text }: EmailMessage) {
    // On your own computer the whole message is printed, which helps when testing.
    // On Vercel only a masked note is written: logs must never hold addresses or codes (the subject can hold a code).
    if (process.env.VERCEL) console.info(`[email] not sent (no email service on this site); was for ${maskEmail(to)}`);
    else console.info(`[email] to=${to} subject="${subject}"\n${text}`);
  }
}

export class ResendEmailProvider implements EmailProvider {
  constructor(
    private apiKey: string,
    private from: string,
  ) {}

  async send({ to, subject, text, html }: EmailMessage) {
    let res: Response;
    try {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [to], subject, text, ...(html ? { html } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      throw new EmailSendError(e instanceof Error && e.name === "TimeoutError" ? "timed out" : "could not reach the email service");
    }
    if (!res.ok) throw new EmailSendError(`email service answered ${res.status}`);
  }
}

export const DEFAULT_FROM = "Afta 10 <codes@afta10.com>";

/** Picks the email service for this request. Preview links never get the real one. */
export function emailProvider(): EmailProvider {
  if (realEmailEnabled() && !isVercelPreview()) {
    return new ResendEmailProvider(process.env.RESEND_API_KEY!.trim(), process.env.EMAIL_FROM?.trim() || DEFAULT_FROM);
  }
  return new ConsoleEmailProvider();
}

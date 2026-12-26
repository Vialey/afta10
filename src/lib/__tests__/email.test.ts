import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emailProvider, EmailSendError, maskEmail, ResendEmailProvider } from "../providers/email";
import { verificationEmail } from "../emails";
import { MAX_CODES_PER_HOUR, nextSend } from "../auth/codeLimits";

const clear = () => ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "EMAIL_FROM"].forEach((k) => vi.stubEnv(k, ""));
beforeEach(clear);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("which email service is used", () => {
  it("is Resend on the live site once both settings are there", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    expect(emailProvider()).not.toBeInstanceOf(ResendEmailProvider); // key still missing
    vi.stubEnv("RESEND_API_KEY", "re_dummy");
    expect(emailProvider()).toBeInstanceOf(ResendEmailProvider);
  });
  it("is never Resend on preview links, so they can't email real people", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "re_dummy");
    expect(emailProvider()).not.toBeInstanceOf(ResendEmailProvider);
  });
});

describe("sending through Resend", () => {
  it("sends one message from the Afta 10 address with text and HTML", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    await new ResendEmailProvider("re_dummy", "Afta 10 <codes@afta10.com>").send({ to: "jordan@example.com", ...verificationEmail("123456", 15) });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer re_dummy");
    const body = JSON.parse(String(init!.body));
    expect(body).toMatchObject({ from: "Afta 10 <codes@afta10.com>", to: ["jordan@example.com"], subject: "123456 is your Afta 10 code" });
    expect(body.text).toContain("123456");
    expect(body.html).toContain("123456");
  });
  it("reports a refusal with the status only, never the message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("bad key", { status: 403 }));
    const p = new ResendEmailProvider("re_dummy", "x@afta10.com").send({ to: "jordan@example.com", subject: "s", text: "code 123456" });
    await expect(p).rejects.toBeInstanceOf(EmailSendError);
    await expect(p).rejects.toThrow("email service answered 403");
  });
  it("reports when the service can't be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));
    await expect(new ResendEmailProvider("k", "x@afta10.com").send({ to: "a@b.c", subject: "s", text: "t" })).rejects.toThrow("could not reach");
  });
});

describe("logs never hold addresses or codes on Vercel", () => {
  it("writes only a masked note when no email service is connected", async () => {
    vi.stubEnv("VERCEL", "1");
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await emailProvider().send({ to: "jordan@example.com", ...verificationEmail("654321", 15) });
    const written = log.mock.calls.flat().join(" ");
    expect(written).not.toContain("654321");
    expect(written).not.toContain("jordan@example.com");
    expect(written).toContain("j***@example.com");
  });
  it("masks addresses", () => {
    expect(maskEmail("jordan@example.com")).toBe("j***@example.com");
    expect(maskEmail("not-an-address")).toBe("***");
  });
});

describe("limits on new codes", () => {
  const t = (min: number) => new Date(Date.UTC(2026, 11, 25, 12, min));
  it("allows the first code", () => {
    expect(nextSend(null, t(0))).toEqual({ history: { sentAt: t(0), windowStartedAt: t(0), sendsInWindow: 1 } });
  });
  it("asks people to wait a minute between codes", () => {
    const first = nextSend(null, t(0));
    if (!("history" in first)) throw new Error();
    expect(nextSend(first.history, new Date(t(0).getTime() + 30_000))).toHaveProperty("wait");
    expect(nextSend(first.history, t(1))).toHaveProperty("history");
  });
  it(`allows at most ${MAX_CODES_PER_HOUR} codes an hour, then resets`, () => {
    let h = null as Parameters<typeof nextSend>[0];
    for (let i = 0; i < MAX_CODES_PER_HOUR; i++) {
      const r = nextSend(h, t(i * 2));
      if (!("history" in r)) throw new Error(`blocked at ${i}`);
      h = r.history;
    }
    expect(nextSend(h, t(20))).toEqual({ wait: "You've asked for 5 codes in the last hour. Please try again later." });
    expect(nextSend(h, t(61))).toHaveProperty("history");
  });
});

describe("password emails", () => {
  it("makes the reset code email clearly different from the sign-up one", async () => {
    const { passwordResetEmail, passwordChangedEmail } = await import("../emails");
    const reset = passwordResetEmail("246810", 15);
    expect(reset.subject).toBe("246810 is your Afta 10 password reset code");
    expect(reset.text).toContain("246810");
    expect(reset.html).toContain("246810");
    expect(reset.text).toContain("Never share this code");
    const changed = passwordChangedEmail();
    expect(changed.text).toContain("Forgot password?");
    expect(changed.html).not.toMatch(/\d{6}/);
  });
});

describe("email footer", () => {
  it("every email names the support address, the Help centre and the safety line", async () => {
    const e = await import("../emails");
    const all = [
      e.verificationEmail("123456", 15),
      e.passwordResetEmail("123456", 15),
      e.passwordChangedEmail(),
      e.newOrderEmail("abcdef12-0000", 15, "https://example.test"),
      e.orderUpdateEmail("abcdef12-0000", "accepted", "https://example.test"),
      e.shopOrderCancelledEmail("abcdef12-0000", "https://example.test"),
    ];
    for (const m of all) {
      expect(m.text).toContain("support@afta10.com");
      expect(m.text).toContain("https://www.afta10.com/help");
      expect(m.text).toContain("never ask for your password or hand-off code");
      expect(m.html).toContain('href="mailto:support@afta10.com"');
      expect(m.html).toContain('href="https://www.afta10.com/help"');
    }
    expect(e.passwordChangedEmail().text).toMatch(/choose a new password, and email support@afta10\.com\./);
  });
});

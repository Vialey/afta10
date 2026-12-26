// The text of emails the site sends. Plain text always, plus a simple branded HTML version.
// Only digits, fixed words and the fixed support address and Help link are placed into the HTML, so nothing needs escaping.

import { HELP_URL, SUPPORT_EMAIL } from "@/lib/site";

const TAGLINE = "Afta 10, the 24-hour market for St. Vincent and the Grenadines";
const SAFETY = "Afta 10 staff will never ask for your password or hand-off code.";
/** Plain-text footer: support address, Help centre, safety line, tagline. */
const FOOTER = [`Questions? Email ${SUPPORT_EMAIL} or visit the Help centre: ${HELP_URL}`, SAFETY, TAGLINE].join("\n");
const FOOTER_HTML =
  `<b>Questions?</b> Email <a href="mailto:${SUPPORT_EMAIL}" style="color:#0B1D3A;font-weight:700">${SUPPORT_EMAIL}</a> or visit the ` +
  `<a href="${HELP_URL}" style="color:#0B1D3A;font-weight:700">Help centre</a>.<br>${SAFETY}<br><span style="color:#6b7385">${TAGLINE}</span>`;

function layout(rows: string) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#F6F4EF;font-family:Inter,Arial,sans-serif;color:#0B1D3A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0B1D3A;padding:18px 24px;color:#FFC93C;font-size:22px;font-weight:800">AFTA 10</td></tr>
${rows}
<tr><td style="background:#FFF6E3;padding:14px 24px;font-size:13px;line-height:1.6;color:#4b5568">${FOOTER_HTML}</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (text: string, style = "padding:8px 24px;font-size:15px") => `<tr><td style="${style}">${text}</td></tr>`;

function codeEmail(code: string, minutes: number, intro: string, subject: string, ignore: string) {
  const text = [`${intro} ${code}.`, `It expires in ${minutes} minutes.`, "", ignore, "", FOOTER].join("\n");
  const html = layout(
    p(intro.replace(/:$/, "") + ":", "padding:28px 24px 8px;font-size:16px") +
      `<tr><td style="padding:0 24px"><div style="display:inline-block;background:#FFC93C;color:#0B1D3A;font-size:34px;font-weight:800;letter-spacing:6px;padding:12px 20px;border-radius:10px">${code}</div></td></tr>` +
      p(`It expires in ${minutes} minutes.`, "padding:16px 24px 8px;font-size:15px") +
      p(ignore, "padding:8px 24px 28px;font-size:14px;color:#4b5568"),
  );
  return { subject, text, html };
}

export function verificationEmail(code: string, minutes: number) {
  return codeEmail(
    code,
    minutes,
    "Your Afta 10 verification code is",
    `${code} is your Afta 10 code`,
    "If you didn't ask for this code, you can ignore this email. Nobody can use your email address without it.",
  );
}

export function passwordResetEmail(code: string, minutes: number) {
  return codeEmail(
    code,
    minutes,
    "Your code to choose a new Afta 10 password is",
    `${code} is your Afta 10 password reset code`,
    "If you didn't ask to reset your password, ignore this email: your password stays the same. Never share this code; Afta 10 staff will never ask for it.",
  );
}

export function passwordChangedEmail() {
  const subject = "Your Afta 10 password was changed";
  const lines = [
    "The password for your Afta 10 account was just changed, and every device signed in to it was signed out.",
    "If this was you, there's nothing more to do.",
    `If it wasn't you, use “Forgot password?” on the sign-in page straight away to choose a new password, and email ${SUPPORT_EMAIL}.`,
  ];
  return {
    subject,
    text: [...lines, "", FOOTER].join("\n"),
    html: layout(p(lines[0], "padding:28px 24px 8px;font-size:16px") + p(lines[1]) + p(lines[2], "padding:8px 24px 28px;font-size:15px")),
  };
}

// Order emails carry only the order number (6 letters/digits) and fixed words: no names, items or addresses.
const orderNo = (id: string) => id.slice(0, 6).toUpperCase();

function noticeEmail(subject: string, lines: string[], button: { label: string; url: string }) {
  const text = [...lines, "", `${button.label}: ${button.url}`, "", FOOTER].join("\n");
  const html = layout(
    lines.map((l, i) => p(l, i === 0 ? "padding:28px 24px 8px;font-size:16px;font-weight:700" : "padding:8px 24px;font-size:15px")).join("") +
      `<tr><td style="padding:16px 24px 28px"><a href="${button.url}" style="display:inline-block;background:#FFC93C;color:#0B1D3A;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none">${button.label}</a></td></tr>`,
  );
  return { subject, text, html };
}

export function newOrderEmail(orderId: string, minutes: number, siteUrl: string) {
  return noticeEmail(
    `New Afta 10 order #${orderNo(orderId)}`,
    [`You have a new order: #${orderNo(orderId)}.`, `Please accept or decline it within ${minutes} minutes, or it will be cancelled automatically.`],
    { label: "Open your orders", url: `${siteUrl}/vendor-account/orders` },
  );
}

/** To the shop when Afta 10 staff cancel one of its orders. */
export function shopOrderCancelledEmail(orderId: string, siteUrl: string) {
  return noticeEmail(
    `Afta 10 order #${orderNo(orderId)} was cancelled`,
    [`Order #${orderNo(orderId)} was cancelled by Afta 10.`, "You don't need to prepare it. The reason is on your Orders page."],
    { label: "Open your orders", url: `${siteUrl}/vendor-account/orders` },
  );
}

const SHOPPER_UPDATES = {
  accepted: ["was accepted", "The shop is preparing your order."],
  ready: ["is ready", "Your order is ready. Have your hand-off code ready."],
  cancelled: ["was cancelled", "Your order was cancelled. No money was taken."],
} as const;

export function orderUpdateEmail(orderId: string, status: keyof typeof SHOPPER_UPDATES, siteUrl: string) {
  const [verb, line] = SHOPPER_UPDATES[status];
  return noticeEmail(`Your Afta 10 order #${orderNo(orderId)} ${verb}`, [`Order #${orderNo(orderId)} ${verb}.`, line], {
    label: "See your order",
    url: `${siteUrl}/orders/${orderId}`,
  });
}

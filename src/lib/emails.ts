// The text of emails the site sends. Plain text always, plus a simple branded HTML version.
// Only digits and fixed words are placed into the HTML, so nothing needs escaping.

export function verificationEmail(code: string, minutes: number) {
  const subject = `${code} is your Afta 10 code`;
  const text = [
    `Your Afta 10 verification code is ${code}.`,
    `It expires in ${minutes} minutes.`,
    "",
    "If you didn't ask for this code, you can ignore this email. Nobody can use your email address without it.",
    "",
    "Afta 10, the 24-hour market for St. Vincent and the Grenadines",
  ].join("\n");
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#F6F4EF;font-family:Inter,Arial,sans-serif;color:#0B1D3A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0B1D3A;padding:18px 24px;color:#FFC93C;font-size:22px;font-weight:800">AFTA 10</td></tr>
<tr><td style="padding:28px 24px 8px;font-size:16px">Your verification code is</td></tr>
<tr><td style="padding:0 24px"><div style="display:inline-block;background:#FFC93C;color:#0B1D3A;font-size:34px;font-weight:800;letter-spacing:6px;padding:12px 20px;border-radius:10px">${code}</div></td></tr>
<tr><td style="padding:16px 24px 8px;font-size:15px">It expires in ${minutes} minutes.</td></tr>
<tr><td style="padding:8px 24px 28px;font-size:14px;color:#4b5568">If you didn't ask for this code, you can ignore this email. Nobody can use your email address without it.</td></tr>
<tr><td style="background:#FFF6E3;padding:14px 24px;font-size:13px;color:#4b5568">Afta 10, the 24-hour market for St. Vincent and the Grenadines</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

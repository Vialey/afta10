// Keeps buyers and sellers talking only through Afta 10.
// Masks contact details and off-platform invitations; the original text is kept for admin review.

const DIGIT_WORDS = "(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)";

const RULES: { reason: string; pattern: RegExp }[] = [
  { reason: "phone number", pattern: /\+?\d[\d\s().-]{5,}\d/g },
  { reason: "phone number in words", pattern: new RegExp(`\\b(?:${DIGIT_WORDS}[\\s,-]*){4,}`, "gi") },
  { reason: "email address", pattern: /[\w.+-]+@[\w-]+\.[\w.]+/g },
  { reason: "link", pattern: /\b(?:https?:\/\/|www\.)\S+|\b\S+\.(?:com|net|org|vc|me|ly)\b\S*/gi },
  {
    reason: "outside contact",
    pattern: /\b(?:whats\s?app|insta(?:gram)?|facebook|fb|snap(?:chat)?|telegram|cash\s?app|call me|text me|my number|dm me)\b/gi,
  },
];

export interface FilterResult {
  clean: string;
  flagged: boolean;
  reasons: string[];
}

export function filterMessage(text: string): FilterResult {
  let clean = text;
  const reasons: string[] = [];
  for (const { reason, pattern } of RULES) {
    pattern.lastIndex = 0;
    if (pattern.test(clean)) {
      reasons.push(reason);
      pattern.lastIndex = 0;
      clean = clean.replace(pattern, "[hidden]");
    }
  }
  return { clean, flagged: reasons.length > 0, reasons };
}

// Limits on "send me a new code", used only while real email is switched on. They protect the email
// service's daily allowance and stop anyone using the form to flood someone's inbox.

export const MIN_SECONDS_BETWEEN_CODES = 60;
export const MAX_CODES_PER_HOUR = 5;
const HOUR = 60 * 60_000;

export interface SendHistory {
  sentAt: Date | null;
  windowStartedAt: Date | null;
  sendsInWindow: number;
}

/**
 * Decides whether another code may be sent now. Returns a message for the person if not, otherwise
 * the history to store with the new code.
 */
export function nextSend(prev: SendHistory | null, now: Date): { wait: string } | { history: SendHistory } {
  if (prev?.sentAt && now.getTime() - prev.sentAt.getTime() < MIN_SECONDS_BETWEEN_CODES * 1000) {
    return { wait: "Please wait a minute before asking for another code." };
  }
  const windowOpen = !!prev?.windowStartedAt && now.getTime() - prev.windowStartedAt.getTime() < HOUR;
  if (windowOpen && prev!.sendsInWindow >= MAX_CODES_PER_HOUR) {
    return { wait: "You've asked for 5 codes in the last hour. Please try again later." };
  }
  return {
    history: {
      sentAt: now,
      windowStartedAt: windowOpen ? prev!.windowStartedAt : now,
      sendsInWindow: windowOpen ? prev!.sendsInWindow + 1 : 1,
    },
  };
}

// Email goes through this interface. No email service is chosen yet, so the mock
// prints messages to the server console. Swap in a real provider (e.g. Resend, Postmark,
// Amazon SES) by writing a class with the same `send` method.
export interface EmailProvider {
  send(to: string, subject: string, text: string): Promise<void>;
}

class ConsoleEmailProvider implements EmailProvider {
  async send(to: string, subject: string, text: string) {
    console.info(`[email] to=${to} subject="${subject}"\n${text}`);
  }
}

export const email: EmailProvider = new ConsoleEmailProvider();

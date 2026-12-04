import { isTestMode } from "@/lib/mode";
import type { MailConnection } from "@/lib/db/schema";
import type { MailSender, OutgoingEmail } from "./types";

type Env = Record<string, string | undefined>;

/** Test mode only: keeps messages in memory. Nothing leaves the machine. */
export class MockMailSender implements MailSender {
  readonly name = "mock" as const;
  static outbox: (OutgoingEmail & { id: string })[] = [];
  async send(connection: MailConnection, email: OutgoingEmail) {
    if (connection.provider !== "mock") throw new Error("The mock sender only sends from a mock inbox.");
    const id = `mock-${MockMailSender.outbox.length + 1}-${Date.now()}`;
    MockMailSender.outbox.push({ ...email, id });
    // The hosted test site runs for weeks: keep only the latest 50.
    if (MockMailSender.outbox.length > 50) MockMailSender.outbox.splice(0, MockMailSender.outbox.length - 50);
    return { providerMessageId: id };
  }
}

/**
 * MAIL_SENDER  mock (default in test mode) | gmail | outlook (both arrive in round 2b).
 * Returns null when no real sender exists yet: the email option then shows "coming soon".
 */
export function getMailSender(env: Env = process.env): MailSender | null {
  const choice = env.MAIL_SENDER || (isTestMode(env) ? "mock" : "");
  switch (choice) {
    case "mock":
      if (!isTestMode(env)) throw new Error("The mock mail sender is only allowed in test mode.");
      return new MockMailSender();
    case "gmail":
    case "outlook":
    case "":
      return null;
    default:
      throw new Error(`Unknown MAIL_SENDER "${choice}". Use "mock", "gmail" or "outlook".`);
  }
}

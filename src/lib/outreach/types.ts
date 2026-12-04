import type { MailConnection } from "@/lib/db/schema";

/** Text the finder fetched, from which addresses are read. Nothing else is a source. */
export interface SourcePage {
  url: string;
  text: string;
  kind: "job_post" | "company_site";
}

/** A published address read verbatim from a source page. */
export interface FoundContact {
  email: string;
  name: string | null;
  role: string | null;
  kind: "person" | "role_inbox";
  sourceUrl: string;
  sourceKind: "job_post" | "company_site";
}

export interface FinderInput {
  company: string;
  /** The employer's own site, e.g. "https://tamara.co". Null for pasted jobs. */
  site: string | null;
}

/**
 * Fetches public pages that may list a hiring contact. Paid finders (Firecrawl) run only
 * when the candidate asks for contacts on one job. Addresses are read from the pages by
 * extract.ts, never generated.
 */
export interface ContactFinder {
  readonly name: "firecrawl" | "mock";
  pages(input: FinderInput): Promise<{ pages: SourcePage[]; credits: number }>;
}

export interface OutgoingEmail {
  from: { name: string; address: string };
  to: string;
  subject: string;
  /** Plain text only: no HTML, images or tracking pixels. */
  text: string;
  attachments: { filename: string; contentType: string; data: Uint8Array }[];
}

/** Sends from the candidate's own inbox. Called only from the candidate's send tap. */
export interface MailSender {
  readonly name: "mock" | "gmail" | "outlook";
  send(connection: MailConnection, email: OutgoingEmail): Promise<{ providerMessageId: string }>;
}

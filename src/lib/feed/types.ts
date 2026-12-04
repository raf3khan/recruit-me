export type Ats = "greenhouse" | "lever" | "ashby" | "workable" | "smartrecruiters";

/** One employer's public job board, from the seed list in boards.ts. */
export interface Board {
  company: string;
  ats: Ats;
  slug: string;
  /** Where the employer mostly hires, for reference only. Each job's own location decides. */
  countries: string[];
  /** The employer's own site, crawled for published hiring contacts. Unknown: the job post only. */
  site?: string;
  /** False: no email to anyone at this employer (published contacts are EU/UK staff). */
  outreach?: boolean;
}

/** A job as an adapter parses it, before the GCC filter and storage. */
export interface ParsedJob {
  externalId: string;
  title: string;
  /** Location as the board shows it. */
  location: string;
  /** ISO-2 country codes the board gives, if any. */
  countryCodes: string[];
  /** Plain text. Empty when the list endpoint has none (Workable, SmartRecruiters). */
  description: string;
  applyUrl: string;
  postedAt: Date | null;
}

export type FetchJson = (url: string) => Promise<unknown>;

export interface Adapter {
  /** Fetches and parses the board's job list. */
  list(board: Board, fetchJson: FetchJson): Promise<ParsedJob[]>;
  /** Fills in the description for boards whose list has none. */
  detail?(board: Board, job: ParsedJob, fetchJson: FetchJson): Promise<string>;
}

import type { User } from "./db/schema";

/**
 * Monthly allowance per plan (Rafay, Dec 2 2026): Free 5 packs + 3 emails, Max 100 packs + 60 emails.
 * A pack is one tailored resume + cover letter. The stored plan id for Max is still "plus"
 * (database enum and Paddle settings); only the name shown to users changed.
 * Email limits apply once emailing hiring managers is built.
 */
export const PLAN_LIMITS = {
  free: { packs: 5, emails: 3 },
  plus: { packs: 100, emails: 60 },
} as const satisfies Record<User["plan"], { packs: number; emails: number }>;

export const FREE_MONTHLY_PACKS = PLAN_LIMITS.free.packs;
export const MAX_MONTHLY_PACKS = PLAN_LIMITS.plus.packs;

/**
 * Rules for emailing someone who can hire (spec 21 Nov 2026; Firecrawl budget Rafay, 4 Dec 2026).
 * Every number here is enforced on the server. Days and months are Riyadh time.
 */
export const OUTREACH_RULES = {
  /** New emails a candidate can send in one Riyadh day. */
  dailyNew: 10,
  /** At most this many different candidates may email one recipient in the window. */
  perRecipientCandidates: 3,
  perRecipientWindowDays: 30,
  /** Contacts nobody used for this long are deleted. */
  contactTtlDays: 90,
  /** A company's paid lookup is reused for this long. */
  lookupCacheDays: 30,
  /** Paid lookups a candidate can start in one Riyadh day. */
  lookupsPerDay: 10,
  /** Firecrawl: 1 map call plus at most this many page scrapes per lookup (about 1 credit each). */
  maxScrapePages: 3,
  /** At most this many contacts are offered per job. */
  maxContacts: 3,
  /** Reminder to follow up after this many working days. */
  followUpWorkingDays: 5,
  /** The draft's body should be within this many words. */
  draftWords: [80, 120] as const,
} as const;

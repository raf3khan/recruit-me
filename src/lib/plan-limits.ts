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

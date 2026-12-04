const TITLE_YES =
  /\b(intern|internship|graduate|grad|new grad|trainee|apprentice|junior|jr|entry[- ]level|fresh|tamheer|tawteen|co-?op|associate|analyst|program|programme)\b/i;
const SENIOR = /\b(senior|sr|lead|principal|staff|leader|supervisor|head|director|manager|vp|chief|expert|architect|president|partner)\b|\b(ii|iii|iv)\b/i;
const DESC_YES = /\b(fresh graduates?|recent graduates?|new graduates?|graduate program(me)?|0\s*[-–]\s*[12]\s*years?|no experience required)\b/i;
const YEARS = /(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?(?:\+\s*)?years?(?:'|’)?\s+(?:of\s+)?(?:[a-z-]+\s+){0,4}experience/gi;

/** The smallest "N years ... experience" minimum the description asks for, or null. */
export function minYearsAsked(description: string): number | null {
  let min: number | null = null;
  for (const m of description.matchAll(YEARS)) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n < 40) min = min === null ? n : Math.min(min, n);
  }
  return min;
}

/**
 * A hint, not a promise: does this job look open to a fresh graduate?
 * Based only on the title and description.
 */
export function isGraduateFriendly(title: string, description: string): boolean {
  if (SENIOR.test(title)) return false;
  const years = minYearsAsked(description);
  if (years !== null && years >= 3) return false;
  return TITLE_YES.test(title) || DESC_YES.test(description);
}

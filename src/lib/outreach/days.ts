const RIYADH_MS = 3 * 60 * 60 * 1000;

/** Start of the current Riyadh day (UTC+3, no daylight saving), as a UTC instant. */
export function dayStart(now = new Date()): Date {
  const r = new Date(now.getTime() + RIYADH_MS);
  return new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), r.getUTCDate()) - RIYADH_MS);
}

/**
 * `days` working days after `from`. The weekend is Friday and Saturday, except in the UAE
 * (Saturday and Sunday). Days are counted in Gulf local time (UTC+3 is close enough for a reminder).
 */
export function addWorkingDays(from: Date, days: number, country: string | null = null): Date {
  const weekend = country === "AE" ? [6, 0] : [5, 6];
  const d = new Date(from.getTime());
  let left = days;
  while (left > 0) {
    d.setTime(d.getTime() + 86_400_000);
    if (!weekend.includes(new Date(d.getTime() + RIYADH_MS).getUTCDay())) left--;
  }
  return d;
}

import { timingSafeEqual } from "node:crypto";

/**
 * Who may start the feed run. Vercel's cron sends `Authorization: Bearer <CRON_SECRET>`.
 * With no secret set, only development may run it: a production build (including a
 * hosted TEST_MODE site) refuses rather than leave the route open.
 */
export function cronAllowed(
  authorization: string | null,
  env: Record<string, string | undefined> = process.env,
): { ok: true } | { ok: false; status: 401 | 503 } {
  const secret = env.CRON_SECRET;
  if (!secret) return env.NODE_ENV === "production" ? { ok: false, status: 503 } : { ok: true };
  const given = Buffer.from(authorization ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  // Constant-time compare, so the secret can't be guessed from response timing.
  return given.length === wanted.length && timingSafeEqual(given, wanted) ? { ok: true } : { ok: false, status: 401 };
}

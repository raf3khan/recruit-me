import { getDb } from "@/lib/db";
import { cronAllowed } from "@/lib/feed/cron-auth";
import { runFeed } from "@/lib/feed/run";
import { purgeOutreach } from "@/lib/outreach/service";

// Vercel's limit with fluid compute (Hobby and Pro); the run usually takes well under a minute.
export const maxDuration = 300;

/**
 * Nightly: fetches employers' free public job boards, and deletes contacts unused for 90 days
 * (outreach spec). No paid call of any kind.
 */
export async function GET(request: Request) {
  const allowed = cronAllowed(request.headers.get("authorization"));
  if (!allowed.ok) return new Response(allowed.status === 401 ? "Unauthorized" : "CRON_SECRET is not set", { status: allowed.status });
  const db = await getDb();
  // The 90-day purge runs first, so a feed failure never skips it.
  const purged = await purgeOutreach(db);
  const result = await runFeed(db);
  const failed = result.boards.filter((b) => b.error).length;
  console.log(`[feed] ${result.boards.length} boards, ${failed} failed, ${result.deleted} old jobs deleted, ${purged.contacts} old contacts deleted`);
  return Response.json({ ...result, purged }, { headers: { "Cache-Control": "no-store" } });
}

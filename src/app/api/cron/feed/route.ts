import { getDb } from "@/lib/db";
import { cronAllowed } from "@/lib/feed/cron-auth";
import { runFeed } from "@/lib/feed/run";

// Vercel's limit with fluid compute (Hobby and Pro); the run usually takes well under a minute.
export const maxDuration = 300;

/** Nightly: fetches employers' free public job boards. No paid call of any kind. */
export async function GET(request: Request) {
  const allowed = cronAllowed(request.headers.get("authorization"));
  if (!allowed.ok) return new Response(allowed.status === 401 ? "Unauthorized" : "CRON_SECRET is not set", { status: allowed.status });
  const result = await runFeed(await getDb());
  const failed = result.boards.filter((b) => b.error).length;
  console.log(`[feed] ${result.boards.length} boards, ${failed} failed, ${result.deleted} old jobs deleted`);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

import { and, count, desc, eq, isNull, max, sql } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { feedJobs, type FeedJob } from "@/lib/db/schema";
import { isUuid } from "./ids";

export { isUuid };

/** Jobs with less text than this are kept but not listed: tailoring needs a real description. */
export const MIN_DESCRIPTION = 200;
export const PAGE_SIZE = 30;

export interface BoardFilters {
  country?: string;
  city?: string;
  grad?: boolean;
  page?: number;
}

function listable(filters: BoardFilters) {
  return and(
    isNull(feedJobs.closedAt),
    sql`char_length(${feedJobs.description}) >= ${MIN_DESCRIPTION}`,
    filters.country ? eq(feedJobs.country, filters.country) : undefined,
    filters.city ? eq(feedJobs.city, filters.city) : undefined,
    filters.grad ? eq(feedJobs.graduate, true) : undefined,
  );
}

/**
 * Open jobs, graduate-friendly first (Rafay, 3 Dec), each group newest first. Nothing is hidden:
 * senior roles follow. Returns one page and whether there are more.
 */
export async function listFeedJobs(db: Db, filters: BoardFilters): Promise<{ jobs: FeedJob[]; more: boolean; total: number }> {
  const page = Math.max(1, Math.min(filters.page ?? 1, 50));
  const where = listable(filters);
  const [rows, [{ n }]] = await Promise.all([
    db
      .select()
      .from(feedJobs)
      .where(where)
      .orderBy(desc(feedJobs.graduate), desc(sql`coalesce(${feedJobs.postedAt}, ${feedJobs.firstSeenAt})`), desc(feedJobs.id))
      .limit(page * PAGE_SIZE + 1),
    db.select({ n: count() }).from(feedJobs).where(where),
  ]);
  return { jobs: rows.slice(0, page * PAGE_SIZE), more: rows.length > page * PAGE_SIZE, total: n };
}

/** How many open jobs match, without loading any rows. */
export async function countFeedJobs(db: Db, filters: BoardFilters = {}): Promise<number> {
  const [{ n }] = await db.select({ n: count() }).from(feedJobs).where(listable(filters));
  return n;
}

export async function getFeedJob(db: Db, id: string): Promise<FeedJob | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(feedJobs).where(eq(feedJobs.id, id));
  return row ?? null;
}

/** When the board was last refreshed, for the "Updated" line. */
export async function lastUpdated(db: Db): Promise<Date | null> {
  const [row] = await db.select({ at: max(feedJobs.lastSeenAt) }).from(feedJobs).where(isNull(feedJobs.closedAt));
  return row?.at ?? null;
}

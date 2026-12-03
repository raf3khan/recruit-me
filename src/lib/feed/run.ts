import { and, eq, isNull, lt } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { feedJobs } from "@/lib/db/schema";
import { ADAPTERS } from "./adapters";
import { BOARDS } from "./boards";
import { gccPlace } from "./gcc";
import { isGraduateFriendly } from "./graduate";
import { cleanTitle } from "./text";
import type { Board, FetchJson, ParsedJob } from "./types";

/**
 * The nightly feed run. It only reads employers' free public job boards:
 * no language model, no Firecrawl, no paid API. Paid work happens only when a
 * candidate chooses to apply for one job.
 */

export const USER_AGENT = "WadhifaJobFeed/1.0";
const TIMEOUT_MS = 15_000;
const CONCURRENCY = 4;
/** Per board per run, so a first run on a big board can't run long. The rest come the next night. */
const MAX_DETAIL_CALLS = 40;
const DELETE_CLOSED_AFTER_DAYS = 30;
/** The cron function stops at 300 s; stop starting new work well before that so cleanup always runs. */
const BUDGET_MS = 240_000;

/** Only web links are stored: an apply URL ends up in window.open and href on the candidate's page. */
export function isWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

export interface BoardResult {
  company: string;
  ats: string;
  slug: string;
  fetched: number;
  gcc: number;
  added: number;
  closed: number;
  error?: string;
}

export interface FeedRunResult {
  startedAt: string;
  finishedAt: string;
  boards: BoardResult[];
  deleted: number;
}

export const defaultFetchJson: FetchJson = async (url) => {
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export async function runFeed(
  db: Db,
  options: { boards?: Board[]; fetchJson?: FetchJson; now?: Date; budgetMs?: number } = {},
): Promise<FeedRunResult> {
  const boards = options.boards ?? BOARDS;
  const fetchJson = options.fetchJson ?? defaultFetchJson;
  const startedAt = options.now ?? new Date();
  const results: BoardResult[] = [];
  const deadline = Date.now() + (options.budgetMs ?? BUDGET_MS);

  const queue = [...boards];
  async function worker() {
    for (let board = queue.shift(); board; board = queue.shift()) {
      if (Date.now() > deadline) {
        // Out of time: skip the board. Like a failed fetch, it closes nothing and is tried tomorrow.
        results.push({ company: board.company, ats: board.ats, slug: board.slug, fetched: 0, gcc: 0, added: 0, closed: 0, error: "skipped: time budget" });
        continue;
      }
      results.push(await runBoard(db, board, fetchJson, startedAt, deadline));
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, boards.length) }, worker));

  const cutoff = new Date(startedAt.getTime() - DELETE_CLOSED_AFTER_DAYS * 86_400_000);
  const deleted = await db.delete(feedJobs).where(lt(feedJobs.closedAt, cutoff)).returning({ id: feedJobs.id });

  results.sort((a, b) => a.company.localeCompare(b.company));
  return { startedAt: startedAt.toISOString(), finishedAt: new Date().toISOString(), boards: results, deleted: deleted.length };
}

async function runBoard(db: Db, board: Board, fetchJson: FetchJson, now: Date, deadline: number): Promise<BoardResult> {
  const result: BoardResult = { company: board.company, ats: board.ats, slug: board.slug, fetched: 0, gcc: 0, added: 0, closed: 0 };
  const adapter = ADAPTERS[board.ats];
  let parsed: ParsedJob[];
  try {
    parsed = await adapter.list(board, fetchJson);
  } catch (error) {
    // A failed board closes nothing: its jobs stay as they were.
    result.error = error instanceof Error ? error.message : String(error);
    return result;
  }
  result.fetched = parsed.length;

  const existing = new Map(
    (
      await db
        .select({ externalId: feedJobs.externalId, description: feedJobs.description, applyUrl: feedJobs.applyUrl })
        .from(feedJobs)
        .where(and(eq(feedJobs.ats, board.ats), eq(feedJobs.board, board.slug)))
    ).map((r) => [r.externalId, r]),
  );

  let detailCalls = 0;
  for (const job of parsed) {
    const place = gccPlace(job.location, job.countryCodes);
    if (!place) continue;
    result.gcc++;

    let description = job.description;
    const known = existing.get(job.externalId);
    let detailed = false;
    if (!description && known?.description) description = known.description;
    if (!description && adapter.detail && detailCalls < MAX_DETAIL_CALLS && Date.now() < deadline) {
      detailCalls++;
      detailed = true;
      try {
        description = await adapter.detail(board, job, fetchJson);
      } catch {
        description = "";
      }
    }
    // A detail call can replace the list's apply URL (SmartRecruiters' postingUrl). Keep the
    // stored one on nights when no detail call runs, so it isn't overwritten by the list's guess.
    const applyUrl = adapter.detail && !detailed && known && isWebUrl(known.applyUrl) ? known.applyUrl : job.applyUrl;
    if (!isWebUrl(applyUrl)) continue;

    const values = {
      ats: board.ats,
      board: board.slug,
      externalId: job.externalId,
      company: board.company,
      title: cleanTitle(job.title),
      location: job.location,
      city: place.city,
      country: place.country,
      description,
      applyUrl,
      postedAt: job.postedAt,
      graduate: isGraduateFriendly(cleanTitle(job.title), description),
      lastSeenAt: now,
      closedAt: null,
    };
    await db
      .insert(feedJobs)
      .values({ ...values, firstSeenAt: now })
      .onConflictDoUpdate({ target: [feedJobs.ats, feedJobs.board, feedJobs.externalId], set: values });
    if (known === undefined) result.added++;
  }

  const closed = await db
    .update(feedJobs)
    .set({ closedAt: now })
    .where(and(eq(feedJobs.ats, board.ats), eq(feedJobs.board, board.slug), isNull(feedJobs.closedAt), lt(feedJobs.lastSeenAt, now)))
    .returning({ id: feedJobs.id });
  result.closed = closed.length;
  return result;
}


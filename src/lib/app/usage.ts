import { and, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { packs, type User } from "@/lib/db/schema";

import { PLAN_LIMITS } from "@/lib/plan-limits";

export { FREE_MONTHLY_PACKS, MAX_MONTHLY_PACKS, PLAN_LIMITS } from "@/lib/plan-limits";

/** Start of the current month in Riyadh time (UTC+3, no daylight saving), as a UTC instant. */
export function monthStart(now = new Date()): Date {
  const riyadh = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(riyadh.getUTCFullYear(), riyadh.getUTCMonth(), 1) - 3 * 60 * 60 * 1000);
}

export async function packsUsedThisMonth(db: Db, userId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(packs)
    .where(and(eq(packs.userId, userId), gte(packs.createdAt, monthStart(now))));
  return Number(row?.n ?? 0);
}

export interface Usage {
  plan: User["plan"];
  used: number;
  limit: number;
  left: number;
}

export async function usageFor(db: Db, user: Pick<User, "id" | "plan">, now = new Date()): Promise<Usage> {
  const used = await packsUsedThisMonth(db, user.id, now);
  const limit = PLAN_LIMITS[user.plan].packs;
  return { plan: user.plan, used, limit, left: Math.max(0, limit - used) };
}

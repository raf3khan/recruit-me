import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getDb } from "@/lib/db";
import type { FeedJob } from "@/lib/db/schema";
import { getFeedJob, isUuid } from "./store";

/**
 * "This visitor pressed Apply on a feed job." Holds only the feed job id, for a
 * day, so the choice survives sign-in and onboarding. No personal data.
 */
export const APPLY_COOKIE = "wadhifa_apply";
export const APPLY_COOKIE_MAX_AGE = 86_400;

export async function intentJobId(): Promise<string | null> {
  const v = (await cookies()).get(APPLY_COOKIE)?.value;
  return v && isUuid(v) ? v : null;
}

/** The open feed job the visitor is applying to, or null (no intent, or the job closed). */
export async function intentJob(): Promise<FeedJob | null> {
  const id = await intentJobId();
  if (!id) return null;
  // Request time: the job lookup below must not be prerendered with this visitor's cookie.
  await connection();
  const job = await getFeedJob(await getDb(), id);
  return job && !job.closedAt ? job : null;
}

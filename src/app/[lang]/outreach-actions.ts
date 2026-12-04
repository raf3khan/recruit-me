"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/current";
import * as service from "@/lib/app/service";
import { getDb } from "@/lib/db";
import type { User } from "@/lib/db/schema";
import { isLang, type Lang } from "@/lib/i18n";
import { getProvider } from "@/lib/llm";
import { getContactFinder } from "@/lib/outreach/finders";
import { appUrl } from "@/lib/outreach/app-url";
import { getMailSender } from "@/lib/outreach/sender";
import * as outreach from "@/lib/outreach/service";
import { tierFor } from "@/lib/tier";

/**
 * Email to someone who can hire (round 2a). Each action re-reads the session and acts only on the
 * signed-in user's own job. Results carry a reason code; the page words it in the user's language.
 */

type Failure = { ok: false; reason: outreach.OutreachRefusal | "limit" | "error" | "not_found" };
export type OutreachResult<T = object> = ({ ok: true } & T) | Failure;

async function user(langRaw: string): Promise<User> {
  const lang: Lang = isLang(langRaw) ? langRaw : "ar";
  const u = await currentUser();
  if (!u) redirect(`/${lang}/signup`);
  return u;
}

function fail(error: unknown): Failure {
  if (error instanceof outreach.OutreachRefused) return { ok: false, reason: error.reason };
  if (error instanceof service.LimitReached) return { ok: false, reason: "limit" };
  if (error instanceof service.NotFound) return { ok: false, reason: "not_found" };
  console.error("[outreach]", error);
  return { ok: false, reason: "error" };
}

export async function findContactsAction(lang: string, jobId: string): Promise<OutreachResult<{ result: outreach.ContactResult }>> {
  const u = await user(lang);
  try {
    return { ok: true, result: await outreach.findContacts(await getDb(), u, jobId, getContactFinder()) };
  } catch (error) {
    return fail(error);
  }
}

export async function draftOutreachAction(lang: string, jobId: string, contactId: string): Promise<OutreachResult> {
  const u = await user(lang);
  try {
    await outreach.draftOutreach(await getDb(), u, jobId, contactId, getProvider(tierFor(u)));
  } catch (error) {
    return fail(error);
  }
  refresh();
  return { ok: true };
}

export async function saveOutreachAction(lang: string, jobId: string, subject: string, body: string): Promise<OutreachResult> {
  const u = await user(lang);
  try {
    await outreach.saveOutreachDraft(await getDb(), u, jobId, String(subject), String(body));
  } catch (error) {
    return fail(error);
  }
  refresh();
  return { ok: true };
}

export async function connectMockInboxAction(lang: string): Promise<OutreachResult> {
  const u = await user(lang);
  try {
    await outreach.connectMockInbox(await getDb(), u);
  } catch (error) {
    return fail(error);
  }
  refresh();
  return { ok: true };
}

/** The one tap that sends. Saves the candidate's latest edits first, then checks every cap. */
export async function sendOutreachAction(lang: string, jobId: string, subject: string, body: string): Promise<OutreachResult> {
  const u = await user(lang);
  const db = await getDb();
  try {
    await outreach.saveOutreachDraft(db, u, jobId, String(subject), String(body));
    await outreach.sendOutreach(db, u, jobId, getMailSender(), await appUrl());
  } catch (error) {
    return fail(error);
  }
  refresh();
  return { ok: true };
}

export async function disconnectInboxAction(form: FormData) {
  const u = await user(String(form.get("lang") ?? "ar"));
  await outreach.disconnectInbox(await getDb(), u);
  refresh();
}

/** Public: the recipient's stop link. POST only, so link scanners can't opt anyone out. */
export async function optOutAction(token: string): Promise<{ ok: boolean }> {
  try {
    return { ok: await outreach.optOut(await getDb(), String(token)) };
  } catch (error) {
    console.error("[optout]", error);
    return { ok: false };
  }
}

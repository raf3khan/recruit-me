import { randomBytes } from "node:crypto";
import { and, count, countDistinct, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import type { Db } from "@/lib/db";
import {
  contactLookups,
  contacts,
  feedJobs,
  mailConnections,
  outreachEmails,
  suppressions,
  type Contact,
  type MailConnection,
  type OutreachEmail,
  type User,
} from "@/lib/db/schema";
import { BOARDS } from "@/lib/feed/boards";
import type { LlmProvider } from "@/lib/llm/provider";
import { isTestMode } from "@/lib/mode";
import { OUTREACH_RULES, PLAN_LIMITS } from "@/lib/plan-limits";
import { monthStart } from "@/lib/app/usage";
import { getJob, LimitReached, markSent, NotFound } from "@/lib/app/service";
import type { Warning } from "@/lib/tailoring/assemble";
import { coverLetterToDocx, resumeToDocx } from "@/lib/render/docx";
import { dayStart } from "./days";
import { checkOutreach, cleanSubject, composeEmail, outreachFooter, signOff, writeOutreachEmail } from "./draft";
import { emailHash, extractContacts, hostOf, isEuUk, normaliseEmail } from "./extract";
import { mockSiteFor } from "./finders";
import type { ContactFinder, MailSender, SourcePage } from "./types";

/**
 * Emailing someone who can hire, for one job the candidate chose (round 2a).
 * Paid lookups run only from the candidate's tap; every send is the candidate's tap.
 * All caps from the 21 Nov 2026 spec are enforced here, on the server.
 */

export type OutreachRefusal =
  | "not_prepared"
  | "outreach_off"
  | "daily_cap"
  | "recipient_busy"
  | "suppressed"
  | "not_connected"
  | "unavailable"
  | "empty"
  | "already_sent";

export class OutreachRefused extends Error {
  constructor(readonly reason: OutreachRefusal) {
    super(reason);
  }
}

export interface ContactOption {
  id: string;
  email: string;
  name: string | null;
  role: string | null;
  kind: Contact["kind"];
  sourceUrl: string;
  sourceKind: Contact["sourceKind"];
}

export interface ContactResult {
  state: "found" | "none" | "off";
  contacts: ContactOption[];
  /** The candidate reached today's paid lookups; only the job post was read. */
  lookupLimited: boolean;
}

/** The employer's site and outreach switch, from the board list. Pasted jobs: none. */
async function employerFor(db: Db, feedJobId: string | null, company: string | null) {
  if (feedJobId) {
    const [feed] = await db.select({ ats: feedJobs.ats, board: feedJobs.board }).from(feedJobs).where(eq(feedJobs.id, feedJobId));
    const board = feed && BOARDS.find((b) => b.ats === feed.ats && b.slug === feed.board);
    if (board) return { site: board.site ?? null, outreach: board.outreach !== false };
  }
  const named = company ? BOARDS.find((b) => b.company.toLowerCase() === company.toLowerCase()) : undefined;
  return { site: named?.site ?? null, outreach: named?.outreach !== false };
}

async function suppressedSet(db: Db, hashes: string[]): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const rows = await db.select({ h: suppressions.emailHash }).from(suppressions).where(inArray(suppressions.emailHash, hashes));
  return new Set(rows.map((r) => r.h));
}

/** Recipients other candidates have already filled up (3 in 30 days). */
async function busyRecipients(db: Db, userId: string, hashes: string[], now: Date): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const since = new Date(now.getTime() - OUTREACH_RULES.perRecipientWindowDays * 86_400_000);
  const rows = await db
    .select({ h: outreachEmails.recipientHash, n: countDistinct(outreachEmails.userId) })
    .from(outreachEmails)
    .where(and(inArray(outreachEmails.recipientHash, hashes), eq(outreachEmails.status, "sent"), gte(outreachEmails.sentAt, since), ne(outreachEmails.userId, userId)))
    .groupBy(outreachEmails.recipientHash);
  return new Set(rows.filter((r) => Number(r.n) >= OUTREACH_RULES.perRecipientCandidates).map((r) => r.h));
}

async function saveContacts(db: Db, found: ReturnType<typeof extractContacts>, company: string, domain: string, now: Date) {
  for (const c of found) {
    await db
      .insert(contacts)
      .values({ ...c, emailHash: emailHash(c.email), company, domain, foundAt: now, lastSeenAt: now })
      .onConflictDoUpdate({ target: contacts.email, set: { company, domain, lastSeenAt: now, name: c.name ?? sql`${contacts.name}`, role: c.role ?? sql`${contacts.role}`, sourceUrl: c.sourceUrl, sourceKind: c.sourceKind } });
  }
}

/**
 * Finds published contacts for one of the candidate's prepared jobs. The job post's own text is
 * read first (free). The paid finder runs only when the post has no person to write to, the
 * company's lookup is older than 30 days, and the candidate has lookups left today.
 */
export async function findContacts(
  db: Db,
  user: User,
  jobId: string,
  finder: ContactFinder | null,
  now = new Date(),
): Promise<ContactResult> {
  const { job, pack } = await getJob(db, user, jobId);
  if (!pack) throw new OutreachRefused("not_prepared");
  const employer = await employerFor(db, job.feedJobId, job.company);
  if (!employer.outreach) return { state: "off", contacts: [], lookupLimited: false };

  const company = job.company ?? "";
  // The mock finder reads a made-up .example site, never the real one (test mode only).
  const mock = finder?.name === "mock";
  const site = mock ? (company && isTestMode() ? mockSiteFor(company) : null) : employer.site;
  // One key per company for the cache and the contact list.
  // Without a known site, key on the company name: job-board hosts are shared by many employers.
  const domain = hostOf(employer.site) ?? `company:${company.trim().toLowerCase() || job.id}`;

  // 1. The job post (free). Its addresses are the employer's own words.
  const postPage: SourcePage = { url: job.url ?? "job-post", text: job.description, kind: "job_post" };
  const postFound = extractContacts([postPage], { companyDomain: hostOf(employer.site), suppressed: new Set() });
  await saveContacts(db, postFound, company, domain, now);

  // 2. The company site (paid), unless the post already names a person.
  let lookupLimited = false;
  if (finder && site && !postFound.some((c) => c.kind === "person")) {
    const cacheSince = new Date(now.getTime() - OUTREACH_RULES.lookupCacheDays * 86_400_000);
    const [cached] = await db
      .select({ id: contactLookups.id })
      .from(contactLookups)
      .where(and(eq(contactLookups.domain, domain), gte(contactLookups.ranAt, cacheSince)))
      .limit(1);
    if (!cached) {
      const [{ n }] = await db
        .select({ n: count() })
        .from(contactLookups)
        .where(and(eq(contactLookups.userId, user.id), gte(contactLookups.ranAt, dayStart(now))));
      if (n >= OUTREACH_RULES.lookupsPerDay) {
        lookupLimited = true;
      } else {
        let pages: SourcePage[] = [];
        let credits = 0;
        try {
          ({ pages, credits } = await finder.pages({ company, site }));
        } catch (error) {
          console.error("contact lookup failed", error);
        }
        const siteFound = extractContacts(pages, { companyDomain: hostOf(site), suppressed: new Set() });
        await saveContacts(db, siteFound, company, domain, now);
        await db.insert(contactLookups).values({ domain, userId: user.id, finder: finder.name, credits, found: siteFound.length, ranAt: now });
      }
    }
  }

  // 3. Everything known for this company, minus suppressed and busy recipients, best first.
  const rows = await db.select().from(contacts).where(eq(contacts.domain, domain));
  const hashes = rows.map((r) => r.emailHash);
  const [blocked, busy] = await Promise.all([suppressedSet(db, hashes), busyRecipients(db, user.id, hashes, now)]);
  const rank = (c: Contact) => (c.kind === "person" && c.role ? 0 : c.kind === "role_inbox" ? 1 : 2) + (c.sourceKind === "job_post" ? 0 : 0.5);
  const options = rows
    .filter((r) => !blocked.has(r.emailHash) && !busy.has(r.emailHash) && !isEuUk(r.email))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, OUTREACH_RULES.maxContacts)
    .map(({ id, email, name, role, kind, sourceUrl, sourceKind }) => ({ id, email, name, role, kind, sourceUrl, sourceKind }));
  return { state: options.length > 0 ? "found" : "none", contacts: options, lookupLimited };
}

export async function getOutreach(db: Db, user: User, jobId: string): Promise<OutreachEmail | null> {
  const [row] = await db.select().from(outreachEmails).where(and(eq(outreachEmails.userId, user.id), eq(outreachEmails.jobId, jobId)));
  return row ?? null;
}

/** Writes (or rewrites, for another contact) the draft for one job. Nothing is sent. */
export async function draftOutreach(db: Db, user: User, jobId: string, contactId: string, llm: LlmProvider): Promise<OutreachEmail> {
  const { job, pack } = await getJob(db, user, jobId);
  if (!pack || !user.profile) throw new OutreachRefused("not_prepared");
  const existing = await getOutreach(db, user, jobId);
  if (existing?.status === "sent") throw new OutreachRefused("already_sent");
  const [contact] = await db.select().from(contacts).where(eq(contacts.id, contactId));
  if (!contact) throw new NotFound();
  // Only a contact found for this job's company may be chosen.
  const employer = await employerFor(db, job.feedJobId, job.company);
  if (!employer.outreach) throw new OutreachRefused("outreach_off");
  if (contact.company !== (job.company ?? "")) throw new NotFound();
  if ((await suppressedSet(db, [contact.emailHash])).size > 0) throw new OutreachRefused("suppressed");

  const { subject, body } = await writeOutreachEmail(llm, user.profile, pack.pack.analysis, { title: job.title, company: job.company, location: job.location, description: job.description, url: job.url }, contact);
  const warnings = checkOutreach(user.profile, body, `${job.title} ${job.company ?? ""}`);
  const values = { contactId: contact.id, recipientEmail: contact.email, recipientHash: contact.emailHash, subject, body, warnings, status: "draft" as const };
  if (existing) {
    const [row] = await db.update(outreachEmails).set(values).where(eq(outreachEmails.id, existing.id)).returning();
    return row;
  }
  const [row] = await db.insert(outreachEmails).values({ ...values, userId: user.id, jobId, optOutToken: randomBytes(24).toString("base64url") }).returning();
  return row;
}

/** Saves the candidate's edits to the draft and re-runs the checks. */
export async function saveOutreachDraft(db: Db, user: User, jobId: string, subject: string, body: string): Promise<OutreachEmail> {
  const row = await getOutreach(db, user, jobId);
  if (!row) throw new NotFound();
  if (row.status === "sent") throw new OutreachRefused("already_sent");
  const text = body.replace(/\r\n/g, "\n").trim().slice(0, 4000);
  const subj = cleanSubject(subject);
  if (!text || !subj) throw new OutreachRefused("empty");
  const { job } = await getJob(db, user, jobId);
  const warnings: Warning[] = user.profile ? checkOutreach(user.profile, text, `${job.title} ${job.company ?? ""}`) : [];
  const [saved] = await db.update(outreachEmails).set({ subject: subj, body: text, warnings }).where(eq(outreachEmails.id, row.id)).returning();
  return saved;
}

export interface EmailUsage {
  used: number;
  limit: number;
  left: number;
  today: number;
}

export async function emailUsage(db: Db, user: Pick<User, "id" | "plan">, now = new Date()): Promise<EmailUsage> {
  const sent = (since: Date) =>
    db
      .select({ n: count() })
      .from(outreachEmails)
      .where(and(eq(outreachEmails.userId, user.id), eq(outreachEmails.status, "sent"), gte(outreachEmails.sentAt, since)))
      .then(([r]) => Number(r?.n ?? 0));
  const [used, today] = await Promise.all([sent(monthStart(now)), sent(dayStart(now))]);
  const limit = PLAN_LIMITS[user.plan].emails;
  return { used, limit, left: Math.max(0, limit - used), today };
}

export async function activeConnection(db: Db, user: User): Promise<MailConnection | null> {
  const [row] = await db
    .select()
    .from(mailConnections)
    .where(and(eq(mailConnections.userId, user.id), isNull(mailConnections.revokedAt)))
    .orderBy(sql`${mailConnections.createdAt} desc`)
    .limit(1);
  return row ?? null;
}

/** Test mode only: a pretend inbox, so the whole flow can be tried without Google or Microsoft. */
export async function connectMockInbox(db: Db, user: User): Promise<MailConnection> {
  if (!isTestMode()) throw new OutreachRefused("unavailable");
  const existing = await activeConnection(db, user);
  if (existing) return existing;
  const [row] = await db
    .insert(mailConnections)
    .values({ userId: user.id, provider: "mock", accountEmail: user.profile?.email ?? "you@example.com", scope: "mock.send" })
    .returning();
  return row;
}

export async function disconnectInbox(db: Db, user: User) {
  await db.update(mailConnections).set({ revokedAt: new Date(), tokenEnc: null }).where(and(eq(mailConnections.userId, user.id), isNull(mailConnections.revokedAt)));
}

/**
 * The candidate's send tap. Checks every cap, then sends from the candidate's own inbox with the
 * opt-out line added, then records the application as sent by email.
 */
export async function sendOutreach(
  db: Db,
  user: User,
  jobId: string,
  sender: MailSender | null,
  appUrl: string,
  now = new Date(),
): Promise<OutreachEmail> {
  const row = await getOutreach(db, user, jobId);
  if (!row) throw new NotFound();
  if (row.status === "sent") throw new OutreachRefused("already_sent");
  if (!sender) throw new OutreachRefused("unavailable");
  const { job, pack } = await getJob(db, user, jobId);
  if (!pack) throw new OutreachRefused("not_prepared");
  const employer = await employerFor(db, job.feedJobId, job.company);
  if (!employer.outreach || isEuUk(row.recipientEmail)) throw new OutreachRefused("outreach_off");

  const usage = await emailUsage(db, user, now);
  if (usage.left <= 0) throw new LimitReached();
  if (usage.today >= OUTREACH_RULES.dailyNew) throw new OutreachRefused("daily_cap");
  if ((await suppressedSet(db, [row.recipientHash])).size > 0) throw new OutreachRefused("suppressed");
  if ((await busyRecipients(db, user.id, [row.recipientHash], now)).size > 0) throw new OutreachRefused("recipient_busy");
  const connection = await activeConnection(db, user);
  if (!connection) throw new OutreachRefused("not_connected");

  const [contact] = row.contactId ? await db.select().from(contacts).where(eq(contacts.id, row.contactId)) : [];
  const optOutUrl = `${appUrl.replace(/\/$/, "")}/en/opt-out/${row.optOutToken}`;
  const text = composeEmail(row.body, user.profile?.fullName ?? "", contact?.sourceUrl ?? "", optOutUrl);
  const { providerMessageId } = await sender.send(connection, {
    from: { name: user.profile?.fullName ?? "", address: connection.accountEmail },
    to: normaliseEmail(row.recipientEmail),
    subject: cleanSubject(row.subject),
    text,
    attachments: await attachments(pack.pack.resume, pack.letter),
  });

  const [sent] = await db
    .update(outreachEmails)
    .set({ status: "sent", sentAt: now, sender: sender.name, providerMessageId })
    .where(eq(outreachEmails.id, row.id))
    .returning();
  if (contact) await db.update(contacts).set({ lastUsedAt: now }).where(eq(contacts.id, contact.id));
  await markSent(db, user, jobId, "email");
  return sent;
}

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function attachments(resume: Parameters<typeof resumeToDocx>[0], letter: Parameters<typeof coverLetterToDocx>[0]) {
  const slug = resume.fullName.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "Candidate";
  return [
    { filename: `${slug}-CV.docx`, contentType: DOCX, data: new Uint8Array(await resumeToDocx(resume)) },
    { filename: `${slug}-Cover-Letter.docx`, contentType: DOCX, data: new Uint8Array(await coverLetterToDocx(letter, resume.fullName)) },
  ];
}

/** Everything the job page needs to show the email option, without running any paid service. */
export async function emailPanel(db: Db, user: User, jobId: string, available: boolean, appUrl: string, now = new Date()) {
  const { job } = await getJob(db, user, jobId);
  const employer = await employerFor(db, job.feedJobId, job.company);
  const [usage, draft, connection, [{ n: lookupsToday }]] = await Promise.all([
    emailUsage(db, user, now),
    getOutreach(db, user, jobId),
    activeConnection(db, user),
    db.select({ n: count() }).from(contactLookups).where(and(eq(contactLookups.userId, user.id), gte(contactLookups.ranAt, dayStart(now)))),
  ]);
  const [contact] = draft?.contactId ? await db.select().from(contacts).where(eq(contacts.id, draft.contactId)) : [];
  const name = user.profile?.fullName ?? "";
  const optOutUrl = draft ? `${appUrl.replace(/\/$/, "")}/en/opt-out/${draft.optOutToken}` : "";
  return {
    available,
    off: !employer.outreach,
    usage,
    lookupsLeft: Math.max(0, OUTREACH_RULES.lookupsPerDay - Number(lookupsToday)),
    connection: connection ? { provider: connection.provider, accountEmail: connection.accountEmail } : null,
    draft: draft
      ? {
          status: draft.status,
          to: draft.recipientEmail,
          // A careers inbox is shown by its address, not its role.
          toName: contact?.name ?? (contact?.kind === "person" ? contact.role : null) ?? null,
          subject: draft.subject,
          body: draft.body,
          warnings: draft.warnings,
          sentAt: draft.sentAt?.toISOString() ?? null,
          sender: draft.sender,
          signOff: signOff(name),
          footer: outreachFooter(contact?.sourceUrl ?? "", optOutUrl),
          sentText: draft.status === "sent" ? composeEmail(draft.body, name, contact?.sourceUrl ?? "", optOutUrl) : null,
        }
      : null,
  };
}

export type EmailPanel = Awaited<ReturnType<typeof emailPanel>>;

/** The recipient's opt-out page. Public: the token is the only key. */
export async function optOutInfo(db: Db, token: string): Promise<{ done: boolean; masked: string } | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [row] = await db
    .select({ hash: outreachEmails.recipientHash, email: outreachEmails.recipientEmail })
    .from(outreachEmails)
    .where(eq(outreachEmails.optOutToken, token));
  if (!row) return null;
  return { done: (await suppressedSet(db, [row.hash])).size > 0, masked: maskEmail(row.email) };
}

/** "sara@lucidya.com" -> "s•••@lucidya.com": enough to recognise, nothing about the candidate. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 1)}•••@${domain ?? ""}`;
}

/** Suppresses the recipient platform-wide and forgets their address. */
export async function optOut(db: Db, token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return false;
  const [row] = await db.select({ hash: outreachEmails.recipientHash }).from(outreachEmails).where(eq(outreachEmails.optOutToken, token));
  if (!row) return false;
  await db.insert(suppressions).values({ emailHash: row.hash, reason: "opt_out" }).onConflictDoNothing();
  await db.delete(contacts).where(eq(contacts.emailHash, row.hash));
  return true;
}

/** Nightly: contacts nobody used for 90 days, and drafts never sent in 90 days, are deleted. */
export async function purgeOutreach(db: Db, now = new Date()): Promise<{ contacts: number; drafts: number }> {
  const cutoff = new Date(now.getTime() - OUTREACH_RULES.contactTtlDays * 86_400_000);
  const gone = await db
    .delete(contacts)
    .where(lt(sql`coalesce(${contacts.lastUsedAt}, ${contacts.foundAt})`, cutoff))
    .returning({ id: contacts.id });
  const drafts = await db
    .delete(outreachEmails)
    .where(and(eq(outreachEmails.status, "draft"), lt(outreachEmails.createdAt, cutoff)))
    .returning({ id: outreachEmails.id });
  return { contacts: gone.length, drafts: drafts.length };
}

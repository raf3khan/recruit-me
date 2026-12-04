import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import * as service from "@/lib/app/service";
import { seal, sealingKey, unseal } from "@/lib/crypto/seal";
import { openDb, type Db } from "@/lib/db";
import { applications, contactLookups, contacts, outreachEmails, outreachSends, suppressions, users, type User } from "@/lib/db/schema";
import { MockProvider } from "@/lib/llm/mock";
import { addWorkingDays, dayStart } from "@/lib/outreach/days";
import { bodyWords, checkOutreach, cleanSubject, composeEmail } from "@/lib/outreach/draft";
import { emailHash, extractContacts } from "@/lib/outreach/extract";
import { FirecrawlContactFinder, getContactFinder, MockContactFinder, pickPages } from "@/lib/outreach/finders";
import { getMailSender, MockMailSender } from "@/lib/outreach/sender";
import * as outreach from "@/lib/outreach/service";
import type { ContactFinder } from "@/lib/outreach/types";
import { OUTREACH_RULES } from "@/lib/plan-limits";
import { SAMPLE_JOB, SAMPLE_PROFILE } from "@/lib/tailoring/sample";

let db: Db;
let phone = 0;
beforeEach(async () => {
  db = await openDb("memory");
  MockMailSender.outbox = [];
});

async function candidate(plan: User["plan"] = "free"): Promise<User> {
  const [u] = await db
    .insert(users)
    .values({ phone: `+9665500000${String(++phone).padStart(2, "0")}`, plan, profile: SAMPLE_PROFILE, addressForm: "masculine", onboardedAt: new Date() })
    .returning();
  return u;
}

/** A prepared job at a company from the board list (Tamara: site tamara.co). */
async function preparedJob(user: User, company = "Tamara", description = SAMPLE_JOB.description) {
  const job = await service.addJob(db, user, { ...SAMPLE_JOB, company, description });
  await service.prepareJob(db, user, job.id, new MockProvider());
  return job;
}

/** A finder whose page lists the given lines on tamara.co. */
function pageFinder(lines: string[]): ContactFinder & { calls: number } {
  return {
    // Acts like Firecrawl on the real site (the mock finder only reads made-up .example sites).
    name: "firecrawl",
    calls: 0,
    async pages() {
      this.calls++;
      return { pages: [{ url: "https://tamara.co/careers", text: lines.join("\n"), kind: "company_site" as const }], credits: 4 };
    },
  };
}

const RULES = { companyDomain: "tamara.co", suppressed: new Set<string>() };

describe("extractContacts: only published, allowed addresses", () => {
  it("keeps only addresses written in the page, never guesses", () => {
    const found = extractContacts([{ url: "https://tamara.co/careers", text: "Talent Acquisition Lead: sara@tamara.co", kind: "company_site" }], RULES);
    expect(found.map((c) => c.email)).toEqual(["sara@tamara.co"]);
    expect(found[0].role).toBe("Talent Acquisition Lead");
    expect(extractContacts([{ url: "https://tamara.co/team", text: "Sara Al-Harbi, Talent Lead", kind: "company_site" }], RULES)).toEqual([]);
  });

  it("drops noreply, info, sales, press, other domains, free mail, EU/UK and suppressed", () => {
    const text = [
      "noreply@tamara.co info@tamara.co sales@tamara.co press@tamara.co",
      "hr@othercompany.com someone@gmail.com recruiter@tamara.co.uk talent@tamara.de",
      "blocked@tamara.co careers@tamara.co",
    ].join("\n");
    const found = extractContacts([{ url: "https://tamara.co/contact", text, kind: "company_site" }], {
      companyDomain: "tamara.co",
      suppressed: new Set([emailHash("blocked@tamara.co")]),
    });
    expect(found.map((c) => c.email)).toEqual(["careers@tamara.co"]);
    expect(found[0].kind).toBe("role_inbox");
  });

  it("reads a name and role from a published \"Name, Role\" line", () => {
    const [c] = extractContacts([{ url: "u", text: "Sara Al-Harbi, Talent Acquisition Lead: sara.alharbi@tamara.co", kind: "company_site" }], RULES);
    expect(c).toMatchObject({ name: "Sara Al-Harbi", role: "Talent Acquisition Lead" });
    const [d] = extractContacts([{ url: "u", text: "Head of Talent: noura@tamara.co", kind: "company_site" }], RULES);
    expect(d).toMatchObject({ name: null, role: "Head of Talent" });
  });

  it("ranks people with a hiring role before role inboxes", () => {
    const text = "Apply: careers@tamara.co\nHead of Talent: noura@tamara.co";
    expect(extractContacts([{ url: "u", text, kind: "company_site" }], RULES).map((c) => c.email)).toEqual(["noura@tamara.co", "careers@tamara.co"]);
  });

  it("accepts a job post's own address even when the site is unknown", () => {
    const found = extractContacts([{ url: "job-post", text: "Send your CV to jobs@smallco.sa", kind: "job_post" }], { companyDomain: null, suppressed: new Set() });
    expect(found.map((c) => c.email)).toEqual(["jobs@smallco.sa"]);
  });
});

describe("Firecrawl finder budget", () => {
  it("makes 1 map and at most 3 scrapes, on the company's own pages", async () => {
    const calls: string[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push(String(url));
      const body = JSON.parse(String(init?.body));
      if (String(url).endsWith("/map")) {
        const links = ["careers", "jobs/1", "contact", "about", "team", "blog/x"].map((p) => ({ url: `https://tamara.co/${p}` }));
        links.push({ url: "https://evil.example/careers" });
        return new Response(JSON.stringify({ success: true, links }));
      }
      return new Response(JSON.stringify({ success: true, data: { markdown: `page ${body.url} careers@tamara.co` } }));
    }) as typeof fetch;
    const result = await new FirecrawlContactFinder("key", fake).pages({ company: "Tamara", site: "https://tamara.co" });
    expect(calls.filter((c) => c.endsWith("/map"))).toHaveLength(1);
    expect(calls.filter((c) => c.endsWith("/scrape"))).toHaveLength(OUTREACH_RULES.maxScrapePages);
    expect(result.credits).toBeLessThanOrEqual(4);
    expect(result.pages.every((p) => p.url.startsWith("https://tamara.co/"))).toBe(true);
  });

  it("picks careers pages first and stays on the site", () => {
    expect(pickPages(["https://tamara.co/blog", "https://tamara.co/contact", "https://tamara.co/careers", "https://x.com/careers"], "https://tamara.co", 3)).toEqual([
      "https://tamara.co/careers",
      "https://tamara.co/contact",
    ]);
  });

  it("uses mocks only in test mode", () => {
    expect(getContactFinder({ NODE_ENV: "production" })).toBeNull();
    expect(getContactFinder({ NODE_ENV: "development" })?.name).toBe("mock");
    expect(() => getContactFinder({ NODE_ENV: "production", CONTACT_FINDER: "mock" })).toThrow();
    expect(getMailSender({ NODE_ENV: "production" })).toBeNull();
    expect(getMailSender({ NODE_ENV: "development" })?.name).toBe("mock");
  });
});

describe("findContacts", () => {
  it("reads the job post first and skips the paid lookup when it names a person", async () => {
    const user = await candidate();
    const job = await preparedJob(user, "Tamara", `${SAMPLE_JOB.description}\nQuestions? Hiring Manager: omar@tamara.co`);
    const finder = pageFinder(["careers@tamara.co"]);
    const result = await outreach.findContacts(db, user, job.id, finder);
    expect(finder.calls).toBe(0);
    expect(result.contacts[0]).toMatchObject({ email: "omar@tamara.co", sourceKind: "job_post" });
  });

  it("reuses a company's lookup for 30 days", async () => {
    const a = await candidate();
    const b = await candidate();
    const finder = pageFinder(["Talent Lead: sara@tamara.co", "careers@tamara.co"]);
    await outreach.findContacts(db, a, (await preparedJob(a)).id, finder);
    const second = await outreach.findContacts(db, b, (await preparedJob(b)).id, finder);
    expect(finder.calls).toBe(1);
    expect(second.contacts.map((c) => c.email)).toEqual(["sara@tamara.co", "careers@tamara.co"]);
    const later = new Date(Date.now() + 31 * 86_400_000);
    await outreach.findContacts(db, b, (await preparedJob(b, "Tamara")).id, finder, later);
    expect(finder.calls).toBe(2);
  });

  it("stops paid lookups after 10 a day per candidate", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    for (let i = 0; i < OUTREACH_RULES.lookupsPerDay; i++) {
      await db.insert(contactLookups).values({ domain: `other${i}.com`, userId: user.id, finder: "mock" });
    }
    const finder = pageFinder(["careers@tamara.co"]);
    const result = await outreach.findContacts(db, user, job.id, finder);
    expect(finder.calls).toBe(0);
    expect(result.lookupLimited).toBe(true);
  });

  it("offers nothing for employers with outreach off", async () => {
    const user = await candidate();
    const job = await preparedJob(user, "Deliveroo", `${SAMPLE_JOB.description}\nhr@deliveroo.ae`);
    expect((await outreach.findContacts(db, user, job.id, pageFinder([]))).state).toBe("off");
  });

  it("needs a prepared job", async () => {
    const user = await candidate();
    const job = await service.addJob(db, user, { ...SAMPLE_JOB, company: "Tamara" });
    await expect(outreach.findContacts(db, user, job.id, null)).rejects.toThrow("not_prepared");
  });
});

describe("draft and send", () => {
  async function ready(user: User, lines = ["Talent Lead: sara@tamara.co"]) {
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(lines));
    await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    return job;
  }

  it("drafts in English within the word range and sends plain text with the opt-out line", async () => {
    const user = await candidate();
    const job = await ready(user);
    const draft = (await outreach.getOutreach(db, user, job.id))!;
    expect(draft.status).toBe("draft");
    expect(bodyWords(draft.body)).toBeGreaterThanOrEqual(OUTREACH_RULES.draftWords[0]);
    expect(draft.warnings).toEqual([]);

    // The candidate edits the body; the footer is still added.
    await outreach.saveOutreachDraft(db, user, job.id, "Junior Data Analyst\r\nBcc: x@y.z", "Dear Sara,\n\nShort note.");
    await outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test");
    const [mail] = MockMailSender.outbox;
    expect(mail.to).toBe("sara@tamara.co");
    expect(mail.subject).toBe("Junior Data Analyst Bcc: x@y.z");
    expect(mail.text).toMatch(/Short note\.\n\nKind regards,\nNoura/);
    expect(mail.text).toContain(`https://app.test/en/opt-out/${draft.optOutToken}`);
    expect(mail.text).not.toMatch(/<img|<html|<a /i);
    const [app] = await db.select().from(applications).where(eq(applications.jobId, job.id));
    expect(app.method).toBe("email");
  });

  it("flags numbers not in the profile and lengths outside 80-120 words", () => {
    const codes = checkOutreach(SAMPLE_PROFILE, "Dear Sara,\n\nI raised sales by 300% at stc.").map((w) => w.code);
    expect(codes).toEqual(["unsupported_number", "length"]);
    expect(cleanSubject("a\nb\tc")).toBe("a b c");
    expect(composeEmail("Hi", "Noura", "job-post", "https://x/en/opt-out/t")).toContain("a public job post");
  });

  it("refuses at the monthly limit (Free: 3)", async () => {
    const user = await candidate("free");
    const job = await ready(user);
    for (let i = 0; i < 3; i++) {
      const j = await service.addJob(db, user, SAMPLE_JOB);
      await db.insert(outreachEmails).values({ userId: user.id, jobId: j.id, recipientEmail: `x${i}@a.sa`, recipientHash: `h${i}`, subject: "s", body: "b", status: "sent", sentAt: new Date(), optOutToken: `tok-${i}-aaaaaaaaaaaaaaaaaaaa` });
    }
    await expect(outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test")).rejects.toBeInstanceOf(service.LimitReached);
    expect(MockMailSender.outbox).toHaveLength(0);
    // No paid lookup or new draft once the month is used up.
    const next = await preparedJob(user);
    await expect(outreach.findContacts(db, user, next.id, pageFinder(["careers@tamara.co"]))).rejects.toBeInstanceOf(service.LimitReached);
  });

  it("refuses the 11th email in one Riyadh day", async () => {
    const user = await candidate("plus");
    for (let i = 0; i < OUTREACH_RULES.dailyNew; i++) {
      const j = await service.addJob(db, user, SAMPLE_JOB);
      await db.insert(outreachEmails).values({ userId: user.id, jobId: j.id, recipientEmail: `x${i}@a.sa`, recipientHash: `h${i}`, subject: "s", body: "b", status: "sent", sentAt: new Date(), optOutToken: `tok-${i}-aaaaaaaaaaaaaaaaaaaa` });
    }
    const job = await ready(user);
    await expect(outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test")).rejects.toThrow("daily_cap");
  });

  it("refuses a recipient 3 other candidates emailed in 30 days", async () => {
    for (let i = 0; i < 3; i++) {
      await db.insert(outreachSends).values({ optOutToken: `other-${i}-aaaaaaaaaaaaaaaaaaaa`, recipientHash: emailHash("sara@tamara.co"), masked: "s•••@tamara.co", senderHash: `other-${i}` });
    }
    const user = await candidate("plus");
    const job = await ready(user, ["Talent Lead: sara@tamara.co", "careers@tamara.co"]);
    // Sara is hidden from the list, so the draft went to careers@; force Sara to test the send check.
    await db.update(outreachEmails).set({ recipientEmail: "sara@tamara.co", recipientHash: emailHash("sara@tamara.co") }).where(eq(outreachEmails.jobId, job.id));
    await expect(outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test")).rejects.toThrow("recipient_busy");
  });

  it("refuses without a connected inbox or a sender", async () => {
    const user = await candidate("plus");
    const job = await ready(user);
    await expect(outreach.sendOutreach(db, user, job.id, null, "https://app.test")).rejects.toThrow("unavailable");
    await outreach.disconnectInbox(db, user);
    await expect(outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test")).rejects.toThrow("not_connected");
  });
});

describe("opt-out, purge, export", () => {
  it("opting out suppresses the address, forgets the contact and never stores it again", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    const draft = await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    // The link exists only in a sent email.
    expect(await outreach.optOutInfo(db, draft.optOutToken)).toBeNull();
    await outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test");
    expect(await outreach.optOutInfo(db, draft.optOutToken)).toEqual({ done: false, masked: "s•••@tamara.co" });
    expect(await outreach.optOut(db, draft.optOutToken)).toBe(true);
    expect(await db.select().from(suppressions)).toHaveLength(1);
    expect(await db.select().from(contacts).where(eq(contacts.email, "sara@tamara.co"))).toHaveLength(0);
    // Another candidate's job post lists her again: she is not stored or offered.
    const other = await candidate("plus");
    const job2 = await preparedJob(other, "Tamara", `${SAMPLE_JOB.description}\nHiring Manager: sara@tamara.co`);
    const again = await outreach.findContacts(db, other, job2.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    expect(again.contacts.map((c) => c.email)).not.toContain("sara@tamara.co");
    expect(await db.select().from(contacts).where(eq(contacts.email, "sara@tamara.co"))).toHaveLength(0);
    expect(await outreach.optOutInfo(db, "not-a-real-token-at-all-xxxx")).toBeNull();
  });

  it("the opt-out link and the per-recipient count survive the candidate deleting their account", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    const draft = await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    await outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test");
    await service.deleteAccount(db, user);
    expect(await db.select().from(outreachEmails)).toHaveLength(0);
    expect(await outreach.optOutInfo(db, draft.optOutToken)).toEqual({ done: false, masked: "s•••@tamara.co" });
    const [send] = await db.select().from(outreachSends);
    expect(send.senderHash).not.toContain(user.id);
    expect(await outreach.optOut(db, draft.optOutToken)).toBe(true);
  });

  it("two send taps at once send one email", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    const results = await Promise.allSettled([
      outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test"),
      outreach.sendOutreach(db, user, job.id, new MockMailSender(), "https://app.test"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(MockMailSender.outbox).toHaveLength(1);
  });

  it("a failed send gives the draft back and frees the caps", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    const broken = { name: "mock" as const, async send(): Promise<{ providerMessageId: string }> { throw new Error("smtp down"); } };
    await expect(outreach.sendOutreach(db, user, job.id, broken as unknown as MockMailSender, "https://app.test")).rejects.toThrow("smtp down");
    expect((await outreach.getOutreach(db, user, job.id))!.status).toBe("draft");
    expect(await db.select().from(outreachSends)).toHaveLength(0);
    expect((await outreach.emailUsage(db, user)).used).toBe(0);
  });

  it("a failed lookup doesn't block the company for 30 days", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const failing: ContactFinder = { name: "firecrawl", async pages() { throw new Error("timeout"); } };
    await outreach.findContacts(db, user, job.id, failing);
    const finder = pageFinder(["careers@tamara.co"]);
    const result = await outreach.findContacts(db, user, job.id, finder);
    expect(finder.calls).toBe(1);
    expect(result.contacts.map((c) => c.email)).toEqual(["careers@tamara.co"]);
  });

  it("a pasted job can't claim another company's address", async () => {
    const user = await candidate("plus");
    const job = await service.addJob(db, user, { ...SAMPLE_JOB, company: "Acme Trading", description: `${SAMPLE_JOB.description}\nContact sara.alharbi@tamara.co or hr@acmetrading.com. logo@2x.png` });
    await service.prepareJob(db, user, job.id, new MockProvider());
    const result = await outreach.findContacts(db, user, job.id, null);
    expect(result.contacts.map((c) => c.email)).toEqual(["hr@acmetrading.com"]);
  });

  it("deletes contacts nobody used for 90 days", async () => {
    const now = new Date("2027-03-01T00:00:00Z");
    const old = new Date(now.getTime() - 91 * 86_400_000);
    const recent = new Date(now.getTime() - 10 * 86_400_000);
    const base = { company: "Tamara", domain: "tamara.co", sourceUrl: "u", sourceKind: "company_site" as const, kind: "person" as const };
    await db.insert(contacts).values([
      { ...base, email: "old@tamara.co", emailHash: "1", foundAt: old },
      { ...base, email: "used@tamara.co", emailHash: "2", foundAt: old, lastUsedAt: recent },
      { ...base, email: "new@tamara.co", emailHash: "3", foundAt: recent },
    ]);
    expect((await outreach.purgeOutreach(db, now)).contacts).toBe(1);
    expect((await db.select().from(contacts)).map((c) => c.email).sort()).toEqual(["new@tamara.co", "used@tamara.co"]);
  });

  it("exports outreach and the inbox without any token; delete removes them", async () => {
    const user = await candidate("plus");
    const job = await preparedJob(user);
    const { contacts: found } = await outreach.findContacts(db, user, job.id, pageFinder(["Talent Lead: sara@tamara.co"]));
    await outreach.draftOutreach(db, user, job.id, found[0].id, new MockProvider());
    await outreach.connectMockInbox(db, user);
    const data = await service.exportData(db, user);
    expect(data.outreachEmails).toHaveLength(1);
    expect(data.mailConnections[0]).toMatchObject({ provider: "mock" });
    expect(JSON.stringify(data)).not.toMatch(/tokenEnc|optOutToken/);
    await service.deleteAccount(db, user);
    expect(await db.select().from(outreachEmails)).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("seals and unseals tokens with MAIL_TOKEN_KEY", () => {
    const key = sealingKey({ MAIL_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64") });
    const sealed = seal("refresh-token", key);
    expect(sealed).not.toContain("refresh-token");
    expect(unseal(sealed, key)).toBe("refresh-token");
    expect(() => unseal(sealed, Buffer.alloc(32, 8))).toThrow();
    expect(() => sealingKey({ MAIL_TOKEN_KEY: "short" })).toThrow();
  });

  it("counts working days without the Gulf weekend", () => {
    // Sunday 6 Dec 2026, 09:00 Riyadh. Five working days later is Sunday 13 Dec (Fri/Sat skipped).
    const sun = new Date("2026-12-06T06:00:00Z");
    expect(addWorkingDays(sun, 5).toISOString().slice(0, 10)).toBe("2026-12-13");
    // UAE weekend is Saturday and Sunday: from Monday 7 Dec, five working days is Monday 14 Dec.
    expect(addWorkingDays(new Date("2026-12-07T06:00:00Z"), 5, "AE").toISOString().slice(0, 10)).toBe("2026-12-14");
    expect(dayStart(new Date("2026-12-06T22:30:00Z")).toISOString()).toBe("2026-12-06T21:00:00.000Z");
  });

  it("the mock finder only uses a made-up .example site, never the real domain", async () => {
    const { pages } = await new MockContactFinder().pages({ company: "Tamara", site: "https://tamara.co" });
    expect(pages.every((p) => p.url.startsWith("https://tamara.example/"))).toBe(true);
    expect(extractContacts(pages, { companyDomain: "tamara.example", suppressed: new Set() }).map((c) => c.email)).toEqual(["sara.alharbi@tamara.example", "careers@tamara.example"]);
  });

  it("test mode on a real employer offers only .example addresses from the mock", async () => {
    const user = await candidate();
    const job = await preparedJob(user, "Tamara");
    const { contacts: found } = await outreach.findContacts(db, user, job.id, new MockContactFinder());
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((c) => c.email.endsWith(".example"))).toBe(true);
  });

  it("companies without a known site on the same job host get their own contacts", async () => {
    const user = await candidate();
    const url = "https://example.com/jobs/1";
    const najd = await service.addJob(db, user, { ...SAMPLE_JOB, company: "Najd Logistics", url });
    const rimal = await service.addJob(db, user, { ...SAMPLE_JOB, company: "Rimal Analytics", url });
    for (const j of [najd, rimal]) await service.prepareJob(db, user, j.id, new MockProvider());
    const a = await outreach.findContacts(db, user, najd.id, new MockContactFinder());
    const b = await outreach.findContacts(db, user, rimal.id, new MockContactFinder());
    expect(a.contacts.every((c) => c.email.endsWith("@najdlogistics.example"))).toBe(true);
    expect(b.contacts.length).toBeGreaterThan(0);
    expect(b.contacts.every((c) => c.email.endsWith("@rimalanalytics.example"))).toBe(true);
  });

  it("numbers from the job title are not flagged", () => {
    const body = "Dear Sara,\n\nI am applying for the 2027 ADIA Residency Program.";
    expect(checkOutreach(SAMPLE_PROFILE, body).map((w) => w.code)).toContain("unsupported_number");
    expect(checkOutreach(SAMPLE_PROFILE, body, "2027 ADIA Residency Program ADIA").map((w) => w.code)).not.toContain("unsupported_number");
  });
});

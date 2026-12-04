import { readFileSync } from "node:fs";
import { eq, isNull } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "@/lib/app/service";
import { openDb, type Db } from "@/lib/db";
import { feedJobs, jobs, users, type User } from "@/lib/db/schema";
import { parseAshby } from "@/lib/feed/adapters/ashby";
import { parseGreenhouse } from "@/lib/feed/adapters/greenhouse";
import { parseLever } from "@/lib/feed/adapters/lever";
import { parseSmartRecruiters, parseSmartRecruitersDetail } from "@/lib/feed/adapters/smartrecruiters";
import { parseWorkable, parseWorkableDetail } from "@/lib/feed/adapters/workable";
import { BOARDS } from "@/lib/feed/boards";
import { cronAllowed } from "@/lib/feed/cron-auth";
import { filterQuery, parseFilters } from "@/lib/feed/filters";
import { gccPlace } from "@/lib/feed/gcc";
import { isGraduateFriendly, minYearsAsked } from "@/lib/feed/graduate";
import { runFeed } from "@/lib/feed/run";
import { insertSampleFeed } from "@/lib/feed/sample";
import { countFeedJobs, listFeedJobs, MIN_DESCRIPTION } from "@/lib/feed/store";
import { cleanTitle, htmlToText } from "@/lib/feed/text";
import type { Board, FetchJson } from "@/lib/feed/types";
import * as llm from "@/lib/llm";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/feed/${name}.json`, import.meta.url), "utf8"));

describe("htmlToText", () => {
  it("keeps paragraphs and list items, decodes entities, drops tags", () => {
    const text = htmlToText("<p>Hello &amp; welcome</p><ul><li>SQL</li><li>Power&nbsp;BI</li></ul><script>alert(1)</script><p>Bye</p>");
    expect(text).toBe("Hello & welcome\n\n• SQL\n• Power BI\n\nBye");
  });
  it("unescapes Greenhouse's entity-escaped HTML first", () => {
    expect(htmlToText("&lt;p&gt;One&lt;/p&gt;&lt;p&gt;Two &amp;amp; three&lt;/p&gt;")).toBe("One\n\nTwo & three");
  });
});

describe("GCC filter", () => {
  it.each([
    ["Riyadh, Riyadh, Saudi Arabia", [], "SA", "Riyadh"],
    ["Dubai", [], "AE", "Dubai"],
    ["Al Khobar, Eastern Province", [], "SA", null],
    ["Kuwait City, Kuwait", [], "KW", "Kuwait City"],
    ["Somewhere", ["sa"], "SA", null],
    ["Doha, Qatar", [], "QA", "Doha"],
  ])("%s -> %s", (location, codes, country, city) => {
    expect(gccPlace(location, codes)).toEqual({ country, city });
  });
  it.each([["Remote"], ["Egypt"], ["London, UK"], ["Remote; Cairo"]])("%s is not GCC", (location) => {
    expect(gccPlace(location, [])).toBeNull();
  });
  it("a non-GCC country code does not make a job GCC", () => {
    expect(gccPlace("Remote", ["PK"])).toBeNull();
  });
});

describe("isGraduateFriendly", () => {
  it.each([
    ["Data Analyst Intern", "", true],
    ["Graduate Program 2027", "", true],
    ["Credit Risk Analyst - Intern", "", true],
    ["Junior Accountant", "", true],
    ["Operations Coordinator", "We welcome fresh graduates.", true],
    ["Senior Data Analyst", "", false],
    ["Analyst", "You have 5+ years of experience in banking.", false],
    ["Associate", "Minimum 3 years of relevant experience", false],
    ["Head of Finance", "fresh graduates", false],
    ["Software Engineer", "", false],
    ["Business Analyst", "1-2 years of experience preferred", true],
  ])("%s / %s -> %s", (title, description, expected) => {
    expect(isGraduateFriendly(title, description)).toBe(expected);
  });
  it("reads the smallest years minimum", () => {
    expect(minYearsAsked("3-5 years of experience, ideally 2 years of experience in SQL")).toBe(2);
    expect(minYearsAsked("No experience needed")).toBeNull();
  });
});

describe("adapters (recorded fixtures)", () => {
  it("Greenhouse: text description, absolute URL, location", () => {
    const jobs = parseGreenhouse(fixture("greenhouse"));
    expect(jobs).toHaveLength(3);
    expect(jobs[0].applyUrl).toMatch(/^https:\/\/job-boards\.greenhouse\.io\/hala\/jobs\/\d+$/);
    expect(jobs[0].location).toBe("Riyadh, Riyadh, Saudi Arabia");
    expect(jobs[0].description.length).toBeGreaterThan(MIN_DESCRIPTION);
    expect(jobs[0].description).not.toMatch(/<\/?[a-z]+|&lt;|&amp;/i);
    expect(jobs[0].postedAt).toBeInstanceOf(Date);
  });
  it("Lever: posting URL from the API, country code, plain text", () => {
    const jobs = parseLever(fixture("lever"));
    expect(jobs).toHaveLength(3);
    const riyadh = jobs.find((j) => j.countryCodes.includes("SA"))!;
    expect(riyadh.applyUrl).toMatch(/^https:\/\/jobs\.lever\.co\/soum\//);
    expect(gccPlace(riyadh.location, riyadh.countryCodes)?.country).toBe("SA");
    expect(jobs.filter((j) => gccPlace(j.location, j.countryCodes))).toHaveLength(1);
  });
  it("Ashby: job URL from the API, listed jobs only", () => {
    const jobs = parseAshby(fixture("ashby"));
    expect(jobs).toHaveLength(3);
    expect(jobs[0].applyUrl).toMatch(/^https:\/\/jobs\.ashbyhq\.com\/ziina\//);
    expect(gccPlace(jobs[0].location, jobs[0].countryCodes)).toEqual({ country: "AE", city: "Dubai" });
    expect(parseAshby({ jobs: [{ ...fixture("ashby").jobs[0], isListed: false }] })).toHaveLength(0);
  });
  it("Workable: list without description, detail fills it", () => {
    const jobs = parseWorkable(fixture("workable"));
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({ externalId: "5294DA8CF4", description: "", applyUrl: "https://apply.workable.com/j/5294DA8CF4" });
    expect(jobs[0].countryCodes).toContain("SA");
    const description = parseWorkableDetail(fixture("workable-detail"));
    expect(description.length).toBeGreaterThan(MIN_DESCRIPTION);
    expect(description).not.toMatch(/<\/?p>/);
  });
  it("SmartRecruiters: list, then detail gives text and the posting URL", () => {
    const jobs = parseSmartRecruiters(fixture("smartrecruiters"), "almosafer");
    expect(jobs).toHaveLength(3);
    expect(jobs[0].countryCodes).toEqual(["sa"]);
    const detail = parseSmartRecruitersDetail(fixture("smartrecruiters-detail"));
    expect(detail.url).toMatch(/^https:\/\/jobs\.smartrecruiters\.com\//);
    expect(detail.description.length).toBeGreaterThan(MIN_DESCRIPTION);
  });
  it("the seed list has no duplicate boards", () => {
    const keys = BOARDS.map((b) => `${b.ats}/${b.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("filters", () => {
  it("ignores unknown values and keeps city and country consistent", () => {
    expect(parseFilters({ country: "XX", page: "-3" })).toEqual({ grad: false, page: 1 });
    expect(parseFilters({ city: "Dubai" })).toEqual({ country: "AE", city: "Dubai", grad: false, page: 1 });
    expect(parseFilters({ country: "SA", city: "Dubai" })).toEqual({ country: "SA", grad: false, page: 1 });
    expect(parseFilters({ grad: "1", page: "2" })).toEqual({ grad: true, page: 2 });
    expect(filterQuery({ country: "SA", grad: true, page: 1 })).toBe("?country=SA&grad=1");
  });
});

describe("cron auth", () => {
  it("needs the bearer secret when one is set", () => {
    const env = { CRON_SECRET: "s3cret", NODE_ENV: "production" };
    expect(cronAllowed(null, env)).toEqual({ ok: false, status: 401 });
    expect(cronAllowed("Bearer wrong", env)).toEqual({ ok: false, status: 401 });
    expect(cronAllowed("Bearer s3cret", env)).toEqual({ ok: true });
  });
  it("refuses in production without a secret, allows in development", () => {
    expect(cronAllowed(null, { NODE_ENV: "production" })).toEqual({ ok: false, status: 503 });
    expect(cronAllowed(null, { NODE_ENV: "development" })).toEqual({ ok: true });
  });
});

// --- the nightly run, with a fake network -------------------------------------

let db: Db;
beforeEach(async () => {
  db = await openDb("memory");
});

const TEST_BOARDS: Board[] = [
  { company: "HALA", ats: "greenhouse", slug: "hala", countries: ["SA"] },
  { company: "SOUM", ats: "lever", slug: "soum", countries: ["SA"] },
  { company: "Lucidya", ats: "workable", slug: "lucidya", countries: ["SA"] },
  { company: "Almosafer", ats: "smartrecruiters", slug: "almosafer", countries: ["SA"] },
];

function fakeFetch(overrides: Record<string, unknown> = {}, failing: string[] = []): FetchJson & { calls: string[] } {
  const calls: string[] = [];
  const fn = (async (url: string) => {
    calls.push(url);
    if (failing.some((f) => url.includes(f))) throw new Error("HTTP 500");
    for (const [key, value] of Object.entries(overrides)) if (url.includes(key)) return value;
    if (url.includes("greenhouse")) return fixture("greenhouse");
    if (url.includes("lever")) return fixture("lever");
    if (url.includes("workable.com/api/v2")) return fixture("workable-detail");
    if (url.includes("workable")) return fixture("workable");
    if (/smartrecruiters.*postings\/\d+/.test(url)) return fixture("smartrecruiters-detail");
    if (url.includes("smartrecruiters")) return fixture("smartrecruiters");
    throw new Error(`unexpected ${url}`);
  }) as FetchJson & { calls: string[] };
  fn.calls = calls;
  return fn;
}

describe("runFeed", () => {
  it("stores GCC jobs only, and makes no model call", async () => {
    const spy = vi.spyOn(llm, "getProvider");
    const fetch = fakeFetch();
    const result = await runFeed(db, { boards: TEST_BOARDS, fetchJson: fetch });
    expect(spy).not.toHaveBeenCalled();
    expect(fetch.calls.every((u) => /greenhouse|lever|workable|smartrecruiters/.test(u))).toBe(true);
    const rows = await db.select().from(feedJobs);
    // 3 HALA + 1 SOUM (Riyadh) + 3 Lucidya + 3 Almosafer
    expect(rows).toHaveLength(10);
    expect(rows.every((r) => ["SA", "AE", "QA", "KW", "BH", "OM"].includes(r.country))).toBe(true);
    expect(result.boards.find((b) => b.slug === "soum")).toMatchObject({ fetched: 3, gcc: 1, added: 1 });
    const intern = rows.find((r) => r.title.startsWith("Credit Risk Analyst"))!;
    expect(intern.graduate).toBe(true);
    expect(intern.city).toBe("Riyadh");
    expect(intern.title).toBe("Credit Risk Analyst - Intern");
  });

  it("fetches a Workable or SmartRecruiters description once, not every night", async () => {
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch() });
    const second = fakeFetch();
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: second, now: new Date(Date.now() + 86_400_000) });
    expect(second.calls.filter((u) => u.includes("api/v2") || /postings\/\d+/.test(u))).toHaveLength(0);
  });

  it("keeps SmartRecruiters' posting URL from the detail call on later nights", async () => {
    const posting = "https://jobs.smartrecruiters.com/AlMosafer/743999812585667-data-intelligence-analyst-officer-senior-officer";
    const sr = () => db.select({ applyUrl: feedJobs.applyUrl }).from(feedJobs).where(eq(feedJobs.ats, "smartrecruiters"));
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch() });
    expect((await sr()).map((r) => r.applyUrl)).toContain(posting);
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch(), now: new Date(Date.now() + 86_400_000) });
    expect((await sr()).map((r) => r.applyUrl)).toContain(posting);
  });

  it("skips boards once the time budget is spent, closing nothing", async () => {
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch() });
    const result = await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch(), budgetMs: -1, now: new Date(Date.now() + 86_400_000) });
    expect(result.boards.every((b) => b.error === "skipped: time budget" && b.closed === 0)).toBe(true);
    expect(await db.select().from(feedJobs).where(isNull(feedJobs.closedAt))).not.toHaveLength(0);
  });

  it("closes jobs that disappear, but a failed board closes nothing", async () => {
    await runFeed(db, { boards: TEST_BOARDS, fetchJson: fakeFetch() });
    const gh = fixture("greenhouse");
    const later = new Date(Date.now() + 86_400_000);
    const result = await runFeed(db, {
      boards: TEST_BOARDS,
      fetchJson: fakeFetch({ "boards-api.greenhouse.io": { jobs: gh.jobs.slice(0, 1) } }, ["api.lever.co"]),
      now: later,
    });
    expect(result.boards.find((b) => b.slug === "hala")!.closed).toBe(2);
    expect(result.boards.find((b) => b.slug === "soum")!.error).toBe("HTTP 500");
    const soum = await db.select().from(feedJobs).where(eq(feedJobs.board, "soum"));
    expect(soum.every((r) => r.closedAt === null)).toBe(true);
  });

  it("deletes jobs closed for over 30 days", async () => {
    await runFeed(db, { boards: TEST_BOARDS.slice(0, 1), fetchJson: fakeFetch() });
    await runFeed(db, { boards: TEST_BOARDS.slice(0, 1), fetchJson: fakeFetch({ greenhouse: { jobs: [] } }), now: new Date(Date.now() + 86_400_000) });
    const result = await runFeed(db, { boards: [], fetchJson: fakeFetch(), now: new Date(Date.now() + 32 * 86_400_000) });
    expect(result.deleted).toBe(3);
  });
});

describe("board list and Apply", () => {
  async function user(onboarded = true): Promise<User> {
    const [u] = await db.insert(users).values({ phone: "+966551112222", onboardedAt: onboarded ? new Date() : null }).returning();
    return u;
  }

  it("lists open jobs and filters by country, city and graduate", async () => {
    await insertSampleFeed(db);
    const all = await listFeedJobs(db, {});
    expect(all.total).toBe(5);
    expect(all.jobs[0].title).toBe("Data Analyst Intern");
    expect((await listFeedJobs(db, { country: "AE" })).jobs.map((j) => j.city)).toEqual(["Dubai"]);
    expect((await listFeedJobs(db, { city: "Dammam" })).total).toBe(1);
    const grads = await listFeedJobs(db, { grad: true });
    expect(grads.jobs.map((j) => j.title)).not.toContain("Senior Data Engineer");
    expect(grads.total).toBe(4);
    expect(await countFeedJobs(db)).toBe(5);
    expect(await countFeedJobs(db, { grad: true })).toBe(4);
  });

  it("marks a job asking 0-2 years as fitting graduates, whatever the field", () => {
    // Tester's F3 "Car Salesman" case: the ad says 0-2 years, so a fresh graduate can apply.
    expect(isGraduateFriendly("Car Salesman", "0-2 years of experience in sales or customer service.")).toBe(true);
  });

  it("lists graduate-friendly jobs first, then the rest, each newest first", async () => {
    await insertSampleFeed(db);
    const future = new Date(Date.now() + 86_400_000);
    await db.update(feedJobs).set({ postedAt: future }).where(eq(feedJobs.title, "Senior Data Engineer"));
    const { jobs, total } = await listFeedJobs(db, {});
    expect(total).toBe(5);
    expect(jobs.map((j) => j.graduate)).toEqual([true, true, true, true, false]);
    expect(jobs.at(-1)!.title).toBe("Senior Data Engineer");
    const dates = jobs.slice(0, 4).map((j) => (j.postedAt ?? j.firstSeenAt).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it("hides jobs whose description is too short to tailor", async () => {
    await insertSampleFeed(db);
    await db.update(feedJobs).set({ description: "Too short." }).where(eq(feedJobs.externalId, "sample-1"));
    expect((await listFeedJobs(db, {})).total).toBe(4);
  });

  it("Apply copies the job once, as the candidate's own row", async () => {
    await insertSampleFeed(db);
    const [feed] = await db.select().from(feedJobs).where(eq(feedJobs.externalId, "sample-1"));
    const u = await user();
    const first = await service.addFeedJob(db, u, feed.id);
    const again = await service.addFeedJob(db, u, feed.id);
    expect(again.id).toBe(first.id);
    expect(first).toMatchObject({ source: "feed", feedJobId: feed.id, title: feed.title, url: feed.applyUrl });
    expect(await db.select().from(jobs).where(eq(jobs.userId, u.id))).toHaveLength(1);
  });

  it("Apply brings back a skipped job", async () => {
    await insertSampleFeed(db);
    const [feed] = await db.select().from(feedJobs).limit(1);
    const u = await user();
    const job = await service.addFeedJob(db, u, feed.id);
    await service.skipJob(db, u, job.id);
    expect((await service.addFeedJob(db, u, feed.id)).skipped).toBe(false);
    expect((await service.listJobs(db, u)).map((r) => r.job.id)).toContain(job.id);
  });

  it("deleting the account keeps the shared feed and removes the copy", async () => {
    await insertSampleFeed(db);
    const [feed] = await db.select().from(feedJobs).limit(1);
    const u = await user();
    await service.addFeedJob(db, u, feed.id);
    await service.deleteAccount(db, u);
    expect(await db.select().from(jobs)).toHaveLength(0);
    expect(await db.select().from(feedJobs)).toHaveLength(5);
  });
});

describe("tester findings (round 1)", () => {
  it("decodes entities in titles, including a bare &amp", () => {
    expect(cleanTitle("Customer Marketing &amp Product Marketing  Lead")).toBe("Customer Marketing & Product Marketing Lead");
    expect(cleanTitle("R&amp;D Analyst")).toBe("R&D Analyst");
    expect(cleanTitle("Q&A Intern")).toBe("Q&A Intern");
  });

  it("shows a board job's location in the page language", async () => {
    const { feedLocation, placeLabel } = await import("@/lib/app/options");
    expect(feedLocation({ city: "Riyadh", country: "SA", location: "Riyadh Province" })).toBe("Riyadh, Saudi Arabia");
    expect(placeLabel("ar", "Riyadh, Saudi Arabia")).toBe("الرياض، السعودية");
    expect(placeLabel("ar", "Yanbu, Saudi Arabia")).toBe("Yanbu، السعودية");
    expect(placeLabel("ar", "King Abdullah Economic City")).toBe("King Abdullah Economic City");
    expect(placeLabel("en", "Riyadh, Saudi Arabia")).toBe("Riyadh, Saudi Arabia");
  });

  it("keeps only web apply URLs", async () => {
    const { isWebUrl } = await import("@/lib/feed/run");
    expect(isWebUrl("https://jobs.example.com/1")).toBe(true);
    expect(isWebUrl("javascript:alert(1)")).toBe(false);
    expect(isWebUrl("data:text/html,x")).toBe(false);
    expect(isWebUrl("not a url")).toBe(false);
  });

  it("checks job ids strictly before they reach the database", async () => {
    const { isUuid } = await import("@/lib/feed/store");
    expect(isUuid("a24ac9ba-6176-435a-b90e-2d77114efdd2")).toBe(true);
    expect(isUuid("-".repeat(36))).toBe(false);
    expect(isUuid("a".repeat(36))).toBe(false);
  });

  it("does not read Amman as Oman", () => {
    expect(gccPlace("عمان، الأردن", [])).toBeNull();
    expect(gccPlace("Muscat, Oman", [])?.country).toBe("OM");
  });

  it("does not mark team leaders or supervisors as graduate jobs", () => {
    expect(isGraduateFriendly("LCPA Team Leader", "Analyst program for fresh graduates.")).toBe(false);
    expect(isGraduateFriendly("Operations Supervisor", "Fresh graduates welcome.")).toBe(false);
  });
});

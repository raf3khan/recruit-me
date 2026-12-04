import { isTestMode } from "@/lib/mode";
import { OUTREACH_RULES } from "@/lib/plan-limits";
import { hostOf } from "./extract";
import type { ContactFinder, FinderInput, SourcePage } from "./types";

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

/** Pages most likely to publish a hiring contact, best first. */
const PAGE_HINTS = [/career|jobs?\b|join|hiring|work-with-us|vacanc/i, /contact/i, /team|people|about/i];

export function pickPages(links: string[], site: string, max: number): string[] {
  const host = hostOf(site);
  const ok = [...new Set(links)].filter((u) => hostOf(u) === host || hostOf(u)?.endsWith(`.${host}`));
  const picked: string[] = [];
  for (const hint of PAGE_HINTS) {
    for (const url of ok) {
      if (picked.length >= max) return picked;
      let path = "";
      try {
        path = new URL(url).pathname;
      } catch {
        continue;
      }
      if (hint.test(path) && !picked.includes(url)) picked.push(url);
    }
  }
  return picked;
}

/**
 * Firecrawl: 1 map call on the company site, then at most OUTREACH_RULES.maxScrapePages
 * scrapes as markdown. About 1 credit each, so at most 4 per lookup (Rafay, 4 Dec 2026).
 * No search, no JSON/LLM extraction.
 */
export class FirecrawlContactFinder implements ContactFinder {
  readonly name = "firecrawl" as const;
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: Fetch = fetch,
    private readonly base = "https://api.firecrawl.dev/v2",
  ) {}

  private async post(path: string, body: unknown): Promise<unknown> {
    const res = await this.fetchImpl(`${this.base}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`Firecrawl ${path} HTTP ${res.status}`);
    return res.json();
  }

  async pages({ site }: FinderInput): Promise<{ pages: SourcePage[]; credits: number }> {
    if (!site) return { pages: [], credits: 0 };
    let credits = 0;
    const map = (await this.post("/map", { url: site, search: "careers jobs contact team", limit: 100 })) as {
      links?: ({ url?: string } | string)[];
    };
    credits += 1;
    const links = (map.links ?? []).map((l) => (typeof l === "string" ? l : (l.url ?? ""))).filter(Boolean);
    const urls = pickPages(links, site, OUTREACH_RULES.maxScrapePages);
    // Always look at the home page when nothing better is mapped: footers often list careers@.
    if (urls.length === 0) urls.push(site);

    const pages: SourcePage[] = [];
    for (const url of urls.slice(0, OUTREACH_RULES.maxScrapePages)) {
      credits += 1;
      try {
        const doc = (await this.post("/scrape", { url, formats: ["markdown"], onlyMainContent: false })) as {
          data?: { markdown?: string; metadata?: { sourceURL?: string; url?: string } };
        };
        const text = doc.data?.markdown ?? "";
        if (text) pages.push({ url, text, kind: "company_site" });
      } catch {
        // One page failing is fine; the others may still have a contact.
      }
    }
    return { pages, credits };
  }
}

/**
 * Test mode only: a fixed careers page on a made-up `.example` site for the company, never the
 * real domain, so a test can't invent an address at a real company. No network, no credits.
 */
export class MockContactFinder implements ContactFinder {
  readonly name = "mock" as const;
  async pages({ company }: FinderInput): Promise<{ pages: SourcePage[]; credits: number }> {
    if (!company.trim()) return { pages: [], credits: 0 };
    const host = hostOf(mockSiteFor(company))!;
    const url = `https://${host}/careers`;
    const text = [
      "# Careers",
      "Questions about a role? Our team reads every message.",
      `Sara Al-Harbi, Talent Acquisition Lead: sara.alharbi@${host}`,
      `Graduate hiring: careers@${host}`,
      `Press enquiries: press@${host}`,
    ].join("\n");
    return { pages: [{ url, text, kind: "company_site" }], credits: 0 };
  }
}

/** A made-up site for companies we have none for, so test mode can show the whole flow. */
export function mockSiteFor(company: string): string {
  const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, "") || "company";
  return `https://${slug}.example`;
}

/**
 * CONTACT_FINDER  firecrawl (default when FIRECRAWL_API_KEY is set) | mock (test mode only)
 * Returns null when no finder is configured: then only the job post's own text is read.
 */
export function getContactFinder(env: Env = process.env): ContactFinder | null {
  const choice = env.CONTACT_FINDER || (env.FIRECRAWL_API_KEY ? "firecrawl" : isTestMode(env) ? "mock" : "");
  switch (choice) {
    case "firecrawl":
      if (!env.FIRECRAWL_API_KEY) throw new Error("CONTACT_FINDER is firecrawl but FIRECRAWL_API_KEY is not set.");
      return new FirecrawlContactFinder(env.FIRECRAWL_API_KEY);
    case "mock":
      if (!isTestMode(env)) throw new Error("The mock contact finder is only allowed in test mode.");
      return new MockContactFinder();
    case "":
      return null;
    default:
      throw new Error(`Unknown CONTACT_FINDER "${choice}". Use "firecrawl" or "mock".`);
  }
}

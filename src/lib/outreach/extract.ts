import { createHash } from "node:crypto";
import type { FoundContact, SourcePage } from "./types";

/**
 * Reads published addresses out of fetched text and applies the outreach rules
 * (spec 21 Nov 2026). Deterministic: an address is kept only if it appears verbatim
 * in a source page. Nothing is built, guessed or completed from a pattern.
 */

const EMAIL = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+/gi;

/** Inboxes that are not about hiring, or ask not to be written to. */
const DROP_LOCAL = /^(no-?reply|do-?not-?reply|donotreply|privacy|legal|press|media|pr|support|help|helpdesk|investors?|ir|info|sales|marketing|billing|accounts?|finance|abuse|security|dpo|compliance|webmaster|admin|contact|hello|customer.*|service|partners?|partnerships|procurement|vendors?)$/i;
/** Published role inboxes for applications: the careers@ fallback. */
const ROLE_INBOX = /^(careers?|jobs?|talent|talents|recruit\w*|hiring|hr|people|join|joinus|work|apply|cv|resumes?)$/i;
const HIRING_WORDS = /\b(talent|recruit\w*|hiring|hr|human resources|people|careers?|head of|manager|lead|director|founder|co-?founder|ceo|cto|coo)\b/i;
/** Free mailboxes are personal, not company contacts. */
const FREE_MAIL = /^(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|aol|proton|protonmail|gmx|yandex|mail)\./i;
/** EU, EEA, UK and Swiss country domains: dropped in the MVP (GDPR). */
const EU_UK_TLD = new Set(
  "uk at be bg hr cy cz dk ee fi fr de gr hu ie it lv lt lu mt nl pl pt ro sk si es se is li no ch eu".split(" "),
);

export const normaliseEmail = (email: string) => email.trim().toLowerCase().replace(/\.$/, "");
export const emailHash = (email: string) => createHash("sha256").update(normaliseEmail(email)).digest("hex");

/** "https://www.tamara.co/x" -> "tamara.co". */
export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

const NOT_A_TLD = /^(png|jpe?g|gif|webp|svg|pdf|docx?|css|js)$/i;
const GENERIC_WORDS = new Set(["the", "and", "group", "company", "holding", "holdings", "inc", "ltd", "llc", "co", "saudi", "arabia", "uae", "gulf", "international", "tech", "technology", "technologies", "solutions", "services", "sample"]);

/** True when the email's domain carries a distinctive word of the company's name (or all of it). */
export function domainNamesCompany(emailDomain: string, company: string): boolean {
  const host = emailDomain.toLowerCase().split(".").slice(0, -1).join("").replace(/[^a-z0-9]/g, "");
  const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (slug.length >= 3 && host.includes(slug)) return true;
  return company
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((w) => w.length >= 3 && !GENERIC_WORDS.has(w) && host.includes(w));
}

function domainMatches(emailDomain: string, companyDomain: string): boolean {
  return emailDomain === companyDomain || emailDomain.endsWith(`.${companyDomain}`) || companyDomain.endsWith(`.${emailDomain}`);
}

export function isEuUk(email: string): boolean {
  const tld = email.split(".").pop()?.toLowerCase() ?? "";
  return EU_UK_TLD.has(tld);
}

/** The words around an address on its own line, used as a role hint ("Talent Acquisition Lead"). */
function lineAround(text: string, index: number, email: string): string {
  const start = text.lastIndexOf("\n", index) + 1;
  const endIdx = text.indexOf("\n", index);
  const line = text.slice(start, endIdx === -1 ? undefined : endIdx);
  return line
    .replace(email, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/mailto:\S*/gi, " ")
    .replace(/[*_#>|`[\]()<>]/g, " ")
    .replace(/\s*[:,–—-]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * "Sara Al-Harbi, Talent Acquisition Lead" -> name and role. Only when the line is plainly
 * "Name, Role" with a hiring role; otherwise the whole line is a role hint, or nothing.
 */
export function splitNameRole(line: string): { name: string | null; role: string | null } {
  if (!line || line.length > 80) return { name: null, role: null };
  const m = /^([A-Z][a-z'’]+(?:[ -](?:Al|al|bin|bint|[A-Z][a-z'’]+))*(?:-[A-Z][a-z'’]+)?)\s*[,–—|-]\s*(.+)$/.exec(line);
  if (m && HIRING_WORDS.test(m[2]) && m[1].split(/[ -]/).length >= 2 && !HIRING_WORDS.test(m[1])) return { name: m[1], role: m[2].trim() };
  return { name: null, role: HIRING_WORDS.test(line) ? line : null };
}

export interface ExtractRules {
  /** The employer's site host ("tamara.co"). Company-site addresses must be on it. */
  companyDomain: string | null;
  /**
   * The job's company, used only when the site is unknown (pasted jobs): a job-post address must
   * then be on a domain that carries the company's name, so a pasted text can't claim another
   * company's people.
   */
  companyName?: string;
  /** Hashes on the platform-wide suppression list. */
  suppressed: Set<string>;
}

/**
 * Every allowed address in the pages, best first: people with a hiring role, then role inboxes,
 * then other people. Each address once, with the first page it was published on.
 */
export function extractContacts(pages: SourcePage[], rules: ExtractRules): FoundContact[] {
  const seen = new Map<string, FoundContact>();
  for (const page of pages) {
    for (const m of page.text.matchAll(EMAIL)) {
      const raw = m[0];
      const email = normaliseEmail(raw);
      if (seen.has(email)) continue;
      if (!page.text.toLowerCase().includes(email)) continue;
      const [local, domain] = email.split("@");
      if (!local || !domain) continue;
      if (DROP_LOCAL.test(local)) continue;
      if (NOT_A_TLD.test(domain.split(".").pop() ?? "")) continue;
      if (FREE_MAIL.test(domain)) continue;
      if (isEuUk(email)) continue;
      if (rules.suppressed.has(emailHash(email))) continue;
      // A company page may only give the company's own addresses. A job post is the
      // employer's own text, so its addresses count even when we don't know the site.
      if (page.kind === "company_site" && !(rules.companyDomain && domainMatches(domain, rules.companyDomain))) continue;
      if (page.kind === "job_post" && rules.companyDomain && !domainMatches(domain, rules.companyDomain)) continue;
      if (page.kind === "job_post" && !rules.companyDomain && rules.companyName !== undefined && !domainNamesCompany(domain, rules.companyName)) continue;

      const kind = ROLE_INBOX.test(local) ? "role_inbox" : "person";
      const around = lineAround(page.text, m.index ?? 0, raw);
      const { name, role } = kind === "person" ? splitNameRole(around) : { name: null, role: around && around.length <= 80 && HIRING_WORDS.test(around) ? around : null };
      seen.set(email, { email, name, role, kind, sourceUrl: page.url, sourceKind: page.kind });
    }
  }
  const rank = (c: FoundContact) => (c.kind === "person" && c.role ? 0 : c.kind === "role_inbox" ? 1 : 2);
  return [...seen.values()].sort((a, b) => rank(a) - rank(b));
}

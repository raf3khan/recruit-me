import { htmlToText } from "../text";
import type { Adapter, ParsedJob } from "../types";
import { toDate } from "./greenhouse";

interface SrJob {
  id: string;
  name: string;
  releasedDate?: string;
  location?: { city?: string; country?: string; fullLocation?: string; remote?: boolean };
  company?: { identifier?: string };
}

const PAGE = 100;
const MAX_PAGES = 10;

export function parseSmartRecruiters(json: unknown, slug: string): ParsedJob[] {
  const jobs = (json as { content?: SrJob[] })?.content ?? [];
  return jobs.map((j) => ({
    externalId: j.id,
    title: j.name,
    location: j.location?.fullLocation || [j.location?.city, j.location?.country].filter(Boolean).join(", "),
    countryCodes: j.location?.country ? [j.location.country] : [],
    description: "",
    // Replaced by the posting URL from the detail call when there is one.
    applyUrl: `https://jobs.smartrecruiters.com/${encodeURIComponent(j.company?.identifier ?? slug)}/${encodeURIComponent(j.id)}`,
    postedAt: toDate(j.releasedDate),
  }));
}

export function parseSmartRecruitersDetail(json: unknown): { description: string; url: string | null } {
  const d = json as { postingUrl?: string; jobAd?: { sections?: Record<string, { title?: string; text?: string }> } };
  const s = d?.jobAd?.sections ?? {};
  const parts = ["jobDescription", "qualifications", "additionalInformation", "companyDescription"]
    .map((k) => htmlToText(s[k]?.text ?? ""))
    .filter(Boolean);
  return { description: parts.join("\n\n"), url: d?.postingUrl ?? null };
}

export const smartrecruiters: Adapter = {
  async list(board, fetchJson) {
    const all: ParsedJob[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const json = (await fetchJson(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings?limit=${PAGE}&offset=${page * PAGE}`,
      )) as { content?: unknown[]; totalFound?: number };
      const batch = parseSmartRecruiters(json, board.slug);
      all.push(...batch);
      if (batch.length < PAGE || (json.totalFound ?? 0) <= all.length) break;
    }
    return all;
  },
  async detail(board, job, fetchJson) {
    const { description, url } = parseSmartRecruitersDetail(
      await fetchJson(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings/${encodeURIComponent(job.externalId)}`),
    );
    if (url) job.applyUrl = url;
    return description;
  },
};

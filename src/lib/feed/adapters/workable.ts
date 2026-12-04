import { htmlToText } from "../text";
import type { Adapter, ParsedJob } from "../types";
import { toDate } from "./greenhouse";

interface WorkableJob {
  shortcode: string;
  title: string;
  url: string;
  city?: string;
  state?: string;
  country?: string;
  published_on?: string;
  locations?: { city?: string; country?: string; countryCode?: string; hidden?: boolean }[];
}

export function parseWorkable(json: unknown): ParsedJob[] {
  const jobs = (json as { jobs?: WorkableJob[] })?.jobs ?? [];
  return jobs.map((j) => {
    const locs = (j.locations ?? []).filter((l) => !l.hidden);
    const places = locs.length ? locs.map((l) => [l.city, l.country].filter(Boolean).join(", ")) : [[j.city, j.country].filter(Boolean).join(", ")];
    return {
      externalId: j.shortcode,
      title: j.title,
      location: [...new Set(places.filter(Boolean))].join("; "),
      countryCodes: locs.map((l) => l.countryCode ?? "").filter(Boolean),
      description: "",
      applyUrl: j.url,
      postedAt: toDate(j.published_on),
    };
  });
}

export function parseWorkableDetail(json: unknown): string {
  const d = json as { description?: string; requirements?: string; benefits?: string };
  return [d?.description, d?.requirements, d?.benefits].map((s) => htmlToText(s ?? "")).filter(Boolean).join("\n\n");
}

export const workable: Adapter = {
  async list(board, fetchJson) {
    return parseWorkable(await fetchJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board.slug)}`));
  },
  async detail(board, job, fetchJson) {
    return parseWorkableDetail(
      await fetchJson(`https://apply.workable.com/api/v2/accounts/${encodeURIComponent(board.slug)}/jobs/${encodeURIComponent(job.externalId)}`),
    );
  },
};

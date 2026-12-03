import type { Adapter, ParsedJob } from "../types";
import { toDate } from "./greenhouse";

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  secondaryLocations?: { location?: string }[];
  address?: { postalAddress?: { addressCountry?: string; addressLocality?: string } } | null;
  descriptionPlain?: string;
  jobUrl: string;
  publishedAt?: string;
  isListed?: boolean;
}

export function parseAshby(json: unknown): ParsedJob[] {
  const jobs = (json as { jobs?: AshbyJob[] })?.jobs ?? [];
  return jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      // Ashby gives the country as a name, so it goes into the location text the GCC check reads.
      const places = [
        j.location,
        ...(j.secondaryLocations ?? []).map((s) => s.location),
        j.address?.postalAddress?.addressLocality,
        j.address?.postalAddress?.addressCountry,
      ].filter(Boolean) as string[];
      return {
        externalId: j.id,
        title: j.title,
        location: [...new Set(places)].join("; "),
        countryCodes: [],
        description: (j.descriptionPlain ?? "").trim(),
        applyUrl: j.jobUrl,
        postedAt: toDate(j.publishedAt),
      };
    });
}

export const ashby: Adapter = {
  async list(board, fetchJson) {
    return parseAshby(
      await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.slug)}?includeCompensation=false`),
    );
  },
};

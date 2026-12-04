import { htmlToText } from "../text";
import type { Adapter, ParsedJob } from "../types";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  content?: string;
  first_published?: string;
  updated_at?: string;
}

export function parseGreenhouse(json: unknown): ParsedJob[] {
  const jobs = (json as { jobs?: GhJob[] })?.jobs ?? [];
  return jobs.map((j) => ({
    externalId: String(j.id),
    title: j.title,
    location: j.location?.name ?? "",
    countryCodes: [],
    description: htmlToText(j.content ?? ""),
    applyUrl: j.absolute_url,
    postedAt: toDate(j.first_published ?? j.updated_at),
  }));
}

export const greenhouse: Adapter = {
  async list(board, fetchJson) {
    return parseGreenhouse(await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.slug)}/jobs?content=true`));
  },
};

export function toDate(v: unknown): Date | null {
  if (v === undefined || v === null || v === "") return null;
  const d = new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

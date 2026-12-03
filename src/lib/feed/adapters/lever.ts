import { htmlToText } from "../text";
import type { Adapter, ParsedJob } from "../types";
import { toDate } from "./greenhouse";

interface LeverJob {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  country?: string;
  createdAt?: number;
  categories?: { location?: string; allLocations?: string[]; commitment?: string };
  descriptionPlain?: string;
  lists?: { text?: string; content?: string }[];
  additionalPlain?: string;
}

export function parseLever(json: unknown): ParsedJob[] {
  const jobs = Array.isArray(json) ? (json as LeverJob[]) : [];
  return jobs.map((j) => {
    const locations = [j.categories?.location, ...(j.categories?.allLocations ?? [])].filter(Boolean) as string[];
    const lists = (j.lists ?? []).map((l) => `${l.text ?? ""}\n${htmlToText(l.content ?? "")}`.trim());
    return {
      externalId: j.id,
      title: j.text,
      location: [...new Set(locations)].join("; "),
      countryCodes: j.country ? [j.country] : [],
      description: [j.descriptionPlain ?? "", ...lists, j.additionalPlain ?? ""].map((s) => s.trim()).filter(Boolean).join("\n\n"),
      // The posting page, which has the employer's own Apply button.
      applyUrl: j.hostedUrl,
      postedAt: toDate(j.createdAt),
    };
  });
}

export const lever: Adapter = {
  async list(board, fetchJson) {
    return parseLever(await fetchJson(`https://api.lever.co/v0/postings/${encodeURIComponent(board.slug)}?mode=json`));
  },
};

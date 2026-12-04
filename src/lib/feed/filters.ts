import { CITY_COUNTRY, isCountry, type Country } from "@/lib/app/options";

export interface Filters {
  country?: Country;
  city?: string;
  grad: boolean;
  page: number;
}

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Reads the board filters from the URL. Unknown values are ignored, never an error. */
export function parseFilters(sp: Raw): Filters {
  const country = one(sp.country);
  const city = one(sp.city);
  const page = Number(one(sp.page));
  const f: Filters = { grad: one(sp.grad) === "1", page: Number.isInteger(page) && page >= 1 && page <= 50 ? page : 1 };
  if (isCountry(country)) f.country = country;
  if (city && CITY_COUNTRY[city] && (!f.country || CITY_COUNTRY[city] === f.country)) {
    f.city = city;
    f.country = CITY_COUNTRY[city];
  }
  return f;
}

export function filterQuery(f: Partial<Filters>): string {
  const q = new URLSearchParams();
  if (f.country) q.set("country", f.country);
  if (f.city) q.set("city", f.city);
  if (f.grad) q.set("grad", "1");
  if (f.page && f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const hasFilters = (f: Filters) => Boolean(f.country || f.city || f.grad);

import type { Lang } from "@/lib/i18n";

/** Choices for job preferences. Stored by their English value; labels per language. */
export const ROLES = ["Data analyst", "BI", "Business analyst", "Operations", "Software", "Marketing", "Finance", "HR"];
export const CITIES = ["Riyadh", "Jeddah", "Dammam", "Dubai", "Abu Dhabi", "Doha", "Kuwait City", "Manama", "Muscat", "Remote"];
export const SECTORS = ["Fintech", "Health", "Retail", "Government", "Energy", "Tech", "Any"];

const AR: Record<string, string> = {
  Riyadh: "الرياض",
  Jeddah: "جدة",
  Dammam: "الدمام",
  Dubai: "دبي",
  "Abu Dhabi": "أبوظبي",
  Doha: "الدوحة",
  "Kuwait City": "الكويت",
  Manama: "المنامة",
  Muscat: "مسقط",
  Remote: "عن بُعد",
  Fintech: "فنتك",
  Health: "صحة",
  Retail: "تجزئة",
  Government: "حكومي",
  Energy: "طاقة",
  Tech: "تقنية",
  Any: "أي قطاع",
  Marketing: "تسويق",
  Finance: "مالية",
  HR: "موارد بشرية",
  Software: "برمجيات",
  Operations: "عمليات",
};

/** Role titles stay in English (they match English job ads); cities and sectors are translated. */
export const optionLabel = (lang: Lang, value: string) => (lang === "ar" ? (AR[value] ?? value) : value);

/** GCC countries on the job board, by ISO code. */
export const COUNTRIES = ["SA", "AE", "QA", "KW", "BH", "OM"] as const;
export type Country = (typeof COUNTRIES)[number];

const COUNTRY_LABELS: Record<Country, { en: string; ar: string }> = {
  SA: { en: "Saudi Arabia", ar: "السعودية" },
  AE: { en: "UAE", ar: "الإمارات" },
  QA: { en: "Qatar", ar: "قطر" },
  KW: { en: "Kuwait", ar: "الكويت" },
  BH: { en: "Bahrain", ar: "البحرين" },
  OM: { en: "Oman", ar: "عُمان" },
};

export const isCountry = (v: unknown): v is Country => typeof v === "string" && (COUNTRIES as readonly string[]).includes(v);
export const countryLabel = (lang: Lang, code: string) => (isCountry(code) ? COUNTRY_LABELS[code][lang] : code);

/** Which country each city in CITIES is in. Remote has none and is never a board filter. */
export const CITY_COUNTRY: Record<string, Country> = {
  Riyadh: "SA",
  Jeddah: "SA",
  Dammam: "SA",
  Dubai: "AE",
  "Abu Dhabi": "AE",
  Doha: "QA",
  "Kuwait City": "KW",
  Manama: "BH",
  Muscat: "OM",
};

export const citiesIn = (country: Country) => CITIES.filter((c) => CITY_COUNTRY[c] === country);

/** "Riyadh, Saudi Arabia" for a feed job's normalised city and country, else the board's own text. */
export function feedLocation(job: { city: string | null; country: string; location: string }): string {
  return job.city && isCountry(job.country) ? `${job.city}, ${countryLabel("en", job.country)}` : job.location;
}

/**
 * A stored English location shown in the page language: known cities and countries are
 * translated part by part ("Riyadh, Saudi Arabia" -> "الرياض، السعودية", "Yanbu, Saudi Arabia"
 * -> "Yanbu، السعودية"); a location with no known part stays as it is.
 */
export function placeLabel(lang: Lang, location: string): string {
  if (lang === "en") return location;
  const parts = location.split(/\s*,\s*/);
  const known = parts.map((p) => AR[p] ?? COUNTRIES.map((c) => COUNTRY_LABELS[c]).find((l) => l.en === p)?.ar);
  return known.some(Boolean) ? parts.map((p, i) => known[i] ?? p).join("، ") : location;
}

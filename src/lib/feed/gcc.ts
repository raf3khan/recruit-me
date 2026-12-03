import { CITIES } from "@/lib/app/options";

export const GCC_COUNTRIES = ["SA", "AE", "QA", "KW", "BH", "OM"] as const;
export type GccCountry = (typeof GCC_COUNTRIES)[number];

const COUNTRY_WORDS: [RegExp, GccCountry][] = [
  [/\b(saudi|ksa|kingdom of saudi)\b|السعودية/i, "SA"],
  [/\b(u\.?a\.?e|united arab emirates|emirates)\b|الإمارات/i, "AE"],
  [/\bqatar\b|قطر/i, "QA"],
  [/\bkuwait\b|الكويت/i, "KW"],
  [/\bbahrain\b|البحرين/i, "BH"],
  // Only "عُمان" with the damma: plain "عمان" is also Amman, Jordan.
  [/\boman\b|عُمان/i, "OM"],
];

/** GCC cities and the country they're in. Names in CITIES are the canonical display names. */
const CITY_WORDS: [RegExp, string | null, GccCountry][] = [
  [/\briyadh\b|الرياض/i, "Riyadh", "SA"],
  [/\bjeddah\b|\bjiddah\b|جدة/i, "Jeddah", "SA"],
  [/\bdammam\b|الدمام/i, "Dammam", "SA"],
  [/\b(al[- ]?)?khobar\b|\bal ?khubar\b|\bdhahran\b|\bjubail\b/i, null, "SA"],
  [/\b(makkah|mecca|madinah|medina|neom|yanbu|abha|tabuk|qiddiya|al[- ]?ula)\b/i, null, "SA"],
  [/\bdubai\b|دبي/i, "Dubai", "AE"],
  [/\babu ?dhabi\b|أبو ?ظبي/i, "Abu Dhabi", "AE"],
  [/\b(sharjah|ajman|ras al[- ]khaimah|fujairah|al ain)\b/i, null, "AE"],
  [/\bdoha\b|الدوحة/i, "Doha", "QA"],
  [/\bkuwait city\b/i, "Kuwait City", "KW"],
  [/\bmanama\b|المنامة/i, "Manama", "BH"],
  [/\bmuscat\b|مسقط/i, "Muscat", "OM"],
];

export interface GccPlace {
  country: GccCountry;
  /** One of CITIES when it matches, else null. */
  city: string | null;
}

/**
 * Decides whether a job is in the GCC from the board's country codes and its
 * location text. Remote jobs with no GCC place are not GCC jobs.
 */
export function gccPlace(location: string, countryCodes: string[] = []): GccPlace | null {
  let city: string | null = null;
  let country: GccCountry | null = null;
  for (const [re, name, c] of CITY_WORDS) {
    if (re.test(location)) {
      country = c;
      city = name && CITIES.includes(name) ? name : null;
      break;
    }
  }
  if (!country) {
    const code = countryCodes.map((c) => c.trim().toUpperCase()).find((c) => (GCC_COUNTRIES as readonly string[]).includes(c));
    if (code) country = code as GccCountry;
  }
  if (!country) {
    for (const [re, c] of COUNTRY_WORDS) {
      if (re.test(location)) {
        country = c;
        break;
      }
    }
  }
  return country ? { country, city } : null;
}

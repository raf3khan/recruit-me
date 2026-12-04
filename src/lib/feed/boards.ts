import type { Board } from "./types";

/**
 * GCC employers with a public job board, checked 3 Dec 2026
 * (docs/loop/2026-12-03-public-job-board/sources.md). Adding an employer is one
 * line. No aggregators or recruitment agencies: only the employer's own board.
 *
 * `site` is where published hiring contacts are looked for (round 2a, filled 4 Dec 2026 from
 * public sources, for Rafay to confirm; left out where unsure). `outreach: false`: Rafay, 4 Dec
 * 2026 (EU/UK staff).
 */
export const BOARDS: Board[] = [
  { company: "Lucidya", ats: "workable", slug: "lucidya", countries: ["SA"], site: "https://lucidya.com" },
  { company: "Salla", ats: "workable", slug: "salla", countries: ["SA"], site: "https://salla.com" },
  { company: "Foodics", ats: "workable", slug: "foodics", countries: ["SA"], site: "https://www.foodics.com" },
  { company: "Mozn", ats: "workable", slug: "mozn-ai", countries: ["SA"], site: "https://mozn.sa" },
  { company: "Tamara", ats: "greenhouse", slug: "tamara", countries: ["SA", "AE"], site: "https://tamara.co" },
  { company: "HALA", ats: "greenhouse", slug: "hala", countries: ["SA"], site: "https://hala.com" },
  { company: "Lean Technologies", ats: "ashby", slug: "leantech", countries: ["SA"], site: "https://leantech.me" },
  { company: "Sarj.ai", ats: "ashby", slug: "sarjai", countries: ["SA"], site: "https://sarj.ai" },
  { company: "Echelon", ats: "ashby", slug: "echeloncareers", countries: ["SA"] },
  { company: "SOUM", ats: "lever", slug: "soum", countries: ["SA"], site: "https://soum.sa" },
  { company: "Infinite pl", ats: "lever", slug: "infinitepl", countries: ["SA"] },
  { company: "BRKZ", ats: "greenhouse", slug: "brkz", countries: ["SA"] },
  { company: "Ninja", ats: "workable", slug: "ananinja", countries: ["SA"], site: "https://ananinja.com" },
  { company: "TAWANTECH", ats: "workable", slug: "tawantech", countries: ["SA"] },
  { company: "Webook", ats: "workable", slug: "webook", countries: ["SA"], site: "https://webook.com" },
  { company: "Almosafer", ats: "smartrecruiters", slug: "almosafer", countries: ["SA"], site: "https://www.almosafer.com" },
  { company: "Seera Group", ats: "smartrecruiters", slug: "seera", countries: ["SA", "AE"], site: "https://www.seera.sa" },
  { company: "Decima International", ats: "greenhouse", slug: "decimainternational", countries: ["SA", "AE"] },
  { company: "Lucid Motors", ats: "greenhouse", slug: "lucidmotors", countries: ["SA"], site: "https://lucidmotors.com" },
  { company: "Roland Berger", ats: "smartrecruiters", slug: "RolandBerger", countries: ["SA"], outreach: false },
  { company: "Jensen Hughes", ats: "greenhouse", slug: "jensenhughes", countries: ["SA", "AE"], site: "https://www.jensenhughes.com" },
  { company: "Ogilvy MENA", ats: "greenhouse", slug: "ogilvymena", countries: ["SA", "QA"], site: "https://www.ogilvy.com" },
  { company: "Teneo", ats: "greenhouse", slug: "teneo", countries: ["SA", "AE"], site: "https://www.teneo.com" },
  { company: "Careem", ats: "greenhouse", slug: "careem", countries: ["AE"], site: "https://www.careem.com" },
  { company: "Deliveroo", ats: "greenhouse", slug: "deliveroo", countries: ["AE"], outreach: false },
  { company: "Delivery Hero", ats: "smartrecruiters", slug: "DeliveryHero", countries: ["AE"], outreach: false },
  { company: "Aldar Properties", ats: "lever", slug: "aldar", countries: ["AE"], site: "https://www.aldar.com" },
  { company: "ADIA", ats: "workable", slug: "adia", countries: ["AE"], site: "https://www.adia.ae" },
  { company: "Ziina", ats: "ashby", slug: "ziina", countries: ["AE"], site: "https://ziina.com" },
  { company: "Analog", ats: "ashby", slug: "analog", countries: ["AE"] },
  { company: "Deeplight", ats: "workable", slug: "deeplight", countries: ["AE"], site: "https://deeplight.ae" },
  { company: "Namshi", ats: "smartrecruiters", slug: "namshi", countries: ["AE"], site: "https://www.namshi.com" },
  { company: "Ghobash Group", ats: "smartrecruiters", slug: "GhobashGroup", countries: ["AE"], site: "https://www.ghobashgroup.com" },
  { company: "Kayali", ats: "workable", slug: "kayali", countries: ["AE"], site: "https://kayali.com" },
  { company: "Tamatem", ats: "workable", slug: "tamatem", countries: ["AE"], site: "https://tamatemplus.com" },
  { company: "Scale AI", ats: "greenhouse", slug: "scaleai", countries: ["KW", "AE", "QA"], site: "https://scale.com" },
  { company: "Carriage", ats: "smartrecruiters", slug: "carriage", countries: ["KW"], site: "https://www.trycarriage.com" },
];

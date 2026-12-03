import type { Board } from "./types";

/**
 * GCC employers with a public job board, checked 3 Dec 2026
 * (docs/loop/2026-12-03-public-job-board/sources.md). Adding an employer is one
 * line. No aggregators or recruitment agencies: only the employer's own board.
 */
export const BOARDS: Board[] = [
  { company: "Lucidya", ats: "workable", slug: "lucidya", countries: ["SA"] },
  { company: "Salla", ats: "workable", slug: "salla", countries: ["SA"] },
  { company: "Foodics", ats: "workable", slug: "foodics", countries: ["SA"] },
  { company: "Mozn", ats: "workable", slug: "mozn-ai", countries: ["SA"] },
  { company: "Tamara", ats: "greenhouse", slug: "tamara", countries: ["SA", "AE"] },
  { company: "HALA", ats: "greenhouse", slug: "hala", countries: ["SA"] },
  { company: "Lean Technologies", ats: "ashby", slug: "leantech", countries: ["SA"] },
  { company: "Sarj.ai", ats: "ashby", slug: "sarjai", countries: ["SA"] },
  { company: "Echelon", ats: "ashby", slug: "echeloncareers", countries: ["SA"] },
  { company: "SOUM", ats: "lever", slug: "soum", countries: ["SA"] },
  { company: "Infinite pl", ats: "lever", slug: "infinitepl", countries: ["SA"] },
  { company: "BRKZ", ats: "greenhouse", slug: "brkz", countries: ["SA"] },
  { company: "Ninja", ats: "workable", slug: "ananinja", countries: ["SA"] },
  { company: "TAWANTECH", ats: "workable", slug: "tawantech", countries: ["SA"] },
  { company: "Webook", ats: "workable", slug: "webook", countries: ["SA"] },
  { company: "Almosafer", ats: "smartrecruiters", slug: "almosafer", countries: ["SA"] },
  { company: "Seera Group", ats: "smartrecruiters", slug: "seera", countries: ["SA", "AE"] },
  { company: "Decima International", ats: "greenhouse", slug: "decimainternational", countries: ["SA", "AE"] },
  { company: "Lucid Motors", ats: "greenhouse", slug: "lucidmotors", countries: ["SA"] },
  { company: "Roland Berger", ats: "smartrecruiters", slug: "RolandBerger", countries: ["SA"] },
  { company: "Jensen Hughes", ats: "greenhouse", slug: "jensenhughes", countries: ["SA", "AE"] },
  { company: "Ogilvy MENA", ats: "greenhouse", slug: "ogilvymena", countries: ["SA", "QA"] },
  { company: "Teneo", ats: "greenhouse", slug: "teneo", countries: ["SA", "AE"] },
  { company: "Careem", ats: "greenhouse", slug: "careem", countries: ["AE"] },
  { company: "Deliveroo", ats: "greenhouse", slug: "deliveroo", countries: ["AE"] },
  { company: "Delivery Hero", ats: "smartrecruiters", slug: "DeliveryHero", countries: ["AE"] },
  { company: "Aldar Properties", ats: "lever", slug: "aldar", countries: ["AE"] },
  { company: "ADIA", ats: "workable", slug: "adia", countries: ["AE"] },
  { company: "Ziina", ats: "ashby", slug: "ziina", countries: ["AE"] },
  { company: "Analog", ats: "ashby", slug: "analog", countries: ["AE"] },
  { company: "Deeplight", ats: "workable", slug: "deeplight", countries: ["AE"] },
  { company: "Namshi", ats: "smartrecruiters", slug: "namshi", countries: ["AE"] },
  { company: "Ghobash Group", ats: "smartrecruiters", slug: "GhobashGroup", countries: ["AE"] },
  { company: "Kayali", ats: "workable", slug: "kayali", countries: ["AE"] },
  { company: "Tamatem", ats: "workable", slug: "tamatem", countries: ["AE"] },
  { company: "Scale AI", ats: "greenhouse", slug: "scaleai", countries: ["KW", "AE", "QA"] },
  { company: "Carriage", ats: "smartrecruiters", slug: "carriage", countries: ["KW"] },
];

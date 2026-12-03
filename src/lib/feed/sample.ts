import type { Db } from "@/lib/db";
import { feedJobs } from "@/lib/db/schema";
import { isGraduateFriendly } from "./graduate";

/**
 * Made-up employers and jobs for test mode, so the board isn't empty before the
 * first nightly run. Never shown in production. Apply URLs go to example.com,
 * never to a real company. The nightly run never fetches the "sample" board, so
 * these jobs stay listed until the database is reset.
 */
const SAMPLES = [
  {
    title: "Data Analyst Intern",
    company: "Waha Pay (sample)",
    location: "Riyadh, Saudi Arabia",
    city: "Riyadh",
    country: "SA",
    description:
      "Waha Pay is a payments company. Our credit risk team is hiring a Data Analyst Intern for six months. You will clean data with SQL, build dashboards in Power BI and present findings to the team every week.\n\nRequirements\n• Final-year student or fresh graduate in Information Systems, Computer Science or Statistics\n• SQL and Excel\n• Power BI or Tableau\n• Arabic and English",
  },
  {
    title: "Graduate BI Developer",
    company: "Rimal Analytics (sample)",
    location: "Riyadh, Saudi Arabia",
    city: "Riyadh",
    country: "SA",
    description:
      "Rimal Analytics builds reporting for retail and government clients. As a Graduate BI Developer you will design Power BI dashboards, merge data sources with SQL and present results to clients.\n\nRequirements\n• Recent graduate in an IT-related field\n• SQL and Power BI\n• Good communication in Arabic and English\n• Azure Data Factory is a plus",
  },
  {
    title: "Junior Operations Analyst",
    company: "Najd Logistics (sample)",
    location: "Dammam, Saudi Arabia",
    city: "Dammam",
    country: "SA",
    description:
      "Najd Logistics is hiring a Junior Operations Analyst to report on deliveries with Excel and SQL, build simple dashboards and support the supply chain team. Fresh graduates are welcome.\n\nRequirements\n• Bachelor's degree in business, engineering or IT\n• Excel and basic SQL\n• Willingness to learn and travel within the Eastern Province",
  },
  {
    title: "Marketing Associate",
    company: "Dana Retail (sample)",
    location: "Dubai, United Arab Emirates",
    city: "Dubai",
    country: "AE",
    description:
      "Dana Retail is looking for a Marketing Associate to run social campaigns, report on results in Google Analytics and support the brand team with launches across the UAE.\n\nRequirements\n• 0-2 years of experience in marketing or e-commerce\n• Google Analytics and Excel\n• Strong written English; Arabic is a plus",
  },
  {
    title: "Senior Data Engineer",
    company: "Sadu Health (sample)",
    location: "Doha, Qatar",
    city: "Doha",
    country: "QA",
    description:
      "Sadu Health runs outpatient clinics across Qatar. We need a Senior Data Engineer to own our data pipelines on Azure, lead two engineers and set data quality standards.\n\nRequirements\n• 6+ years of experience in data engineering\n• Python, SQL, Spark and Azure Data Factory\n• Experience leading a team",
  },
];

export async function insertSampleFeed(db: Db, now = new Date()) {
  for (const [i, s] of SAMPLES.entries()) {
    const values = {
      ats: "greenhouse" as const,
      board: "sample",
      externalId: `sample-${i + 1}`,
      company: s.company,
      title: s.title,
      location: s.location,
      city: s.city,
      country: s.country,
      description: s.description,
      applyUrl: `https://example.com/careers/sample-${i + 1}`,
      postedAt: new Date(now.getTime() - i * 86_400_000),
      graduate: isGraduateFriendly(s.title, s.description),
      lastSeenAt: now,
      closedAt: null,
    };
    await db.insert(feedJobs).values(values).onConflictDoUpdate({ target: [feedJobs.ats, feedJobs.board, feedJobs.externalId], set: values });
  }
}

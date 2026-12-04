import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/lib/auth/current";
import { countryLabel, optionLabel, placeLabel } from "@/lib/app/options";
import type { FeedJob } from "@/lib/db/schema";
import { daysAgo, translator, type Lang } from "@/lib/i18n";
import { Icon } from "./icon";
import { Mark } from "./job-bits";
import { LangSwitch } from "./lang-switch";
import { Logo } from "./page";

/**
 * "Riyadh, Saudi Arabia" from the normalised city. Without a city: the country in Arabic,
 * or the board's own (English) location text in English.
 */
export function locationLine(lang: Lang, job: Pick<FeedJob, "city" | "country" | "location">): string {
  if (job.city) return `${optionLabel(lang, job.city)}${translator(lang)(", ", "، ")}${countryLabel(lang, job.country)}`;
  if (lang === "en") return job.location;
  // No known city: translate what we can ("Yanbu, Saudi Arabia" -> "Yanbu، السعودية"), else the country.
  const label = placeLabel("ar", job.location);
  return label !== job.location ? label : countryLabel("ar", job.country);
}

export function postedLabel(lang: Lang, job: Pick<FeedJob, "postedAt" | "firstSeenAt">, now = new Date()): string {
  const ago = daysAgo(lang, job.postedAt ?? job.firstSeenAt, now);
  return translator(lang)(`Posted ${ago.toLowerCase()}`, `نُشرت ${ago}`);
}

async function AccountLink({ lang }: { lang: Lang }) {
  const user = await currentUser();
  const t = translator(lang);
  return user ? (
    <Link className="btn-text" href={`/${lang}/jobs`}>{t("My jobs", "وظائفي")}</Link>
  ) : (
    <Link className="btn-text" href={`/${lang}/signup`}>{t("Sign in", "دخول")}</Link>
  );
}

/** Header for the public board pages (no app shell). Copy is gender-neutral. */
export function PublicHeader({ lang, title, back }: { lang: Lang; title: string; back?: string }) {
  const t = translator(lang);
  return (
    <header className="top">
      {back ? (
        <Link className="icon-btn" href={back} aria-label={t("Back to jobs", "رجوع للوظائف")}>
          <Icon name="back" />
        </Link>
      ) : (
        <Link href={`/${lang}/board`} aria-label={t("Wadhifa, job board", "وظيفة، لوحة الوظائف")}>
          <Logo lang={lang} name={false} />
        </Link>
      )}
      <h1>{title}</h1>
      <LangSwitch lang={lang} />
      <Suspense fallback={<Link className="btn-text" href={`/${lang}/signup`}>{t("Sign in", "دخول")}</Link>}>
        <AccountLink lang={lang} />
      </Suspense>
    </header>
  );
}

/** "You're applying to <title> at <company>", shown on sign-up and onboarding. Same Arabic for both forms. */
export function IntentBanner({ lang, job }: { lang: Lang; job: Pick<FeedJob, "title" | "company"> }) {
  const t = translator(lang);
  return (
    <div className="reminder intent" role="note">
      <Mark name={job.company} size="2rem" />
      <p className="small">
        {t("You're applying to ", "تقديمك على ")}
        <bdi><b>{job.title}</b></bdi>
        {t(" at ", " في ")}
        <bdi>{job.company}</bdi>
      </p>
    </div>
  );
}

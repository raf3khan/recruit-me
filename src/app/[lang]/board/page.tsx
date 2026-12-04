import Link from "next/link";
import { Suspense } from "react";
import { locationLine, postedLabel, PublicHeader } from "@/components/board-bits";
import { Icon } from "@/components/icon";
import { Mark } from "@/components/job-bits";
import { LegalLinks } from "@/components/legal";
import { citiesIn, COUNTRIES, countryLabel, optionLabel } from "@/lib/app/options";
import { getDb } from "@/lib/db";
import { filterQuery, hasFilters, parseFilters, type Filters } from "@/lib/feed/filters";
import { countFeedJobs, lastUpdated, listFeedJobs, PAGE_SIZE } from "@/lib/feed/store";
import { isLang, jobsCount, translator, type Lang } from "@/lib/i18n";
import { isTestMode } from "@/lib/mode";
import { connection } from "next/server";
import { loadSampleFeedAction } from "../actions";

type Search = Promise<Record<string, string | string[] | undefined>>;

function FilterChips({ lang, f }: { lang: Lang; f: Filters }) {
  const t = translator(lang);
  const base = `/${lang}/board`;
  const chip = (label: string, next: Partial<Filters>, on: boolean, check = false) => (
    <Link className="chip" href={`${base}${filterQuery(next)}`} aria-current={on ? "true" : undefined} scroll={false}>
      {check && on && <Icon name="check" />}
      {label}
    </Link>
  );
  const cities = f.country ? citiesIn(f.country) : [];
  return (
    <nav className="filters" aria-label={t("Filters", "الفلاتر")}>
      <div className="chips">{chip(t("Fits graduates", "تناسب الخريجين"), { ...f, grad: !f.grad, page: 1 }, f.grad, true)}</div>
      <fieldset>
        <legend className="small muted">{t("Country", "الدولة")}</legend>
        <div className="chips">
          {chip(t("All Gulf", "كل الخليج"), { grad: f.grad }, !f.country)}
          {COUNTRIES.map((c) => (
            <span key={c} style={{ display: "contents" }}>
              {chip(countryLabel(lang, c), { grad: f.grad, country: c }, f.country === c)}
            </span>
          ))}
        </div>
      </fieldset>
      {cities.length >= 2 && (
        <fieldset>
          <legend className="small muted">{t("City", "المدينة")}</legend>
          <div className="chips">
            {chip(t("All cities", "كل المدن"), { grad: f.grad, country: f.country }, !f.city)}
            {cities.map((c) => (
              <span key={c} style={{ display: "contents" }}>
                {chip(optionLabel(lang, c), { grad: f.grad, country: f.country, city: c }, f.city === c)}
              </span>
            ))}
          </div>
        </fieldset>
      )}
      {hasFilters(f) && (
        <div>
          <Link className="btn-text" href={base}>{t("Clear filters", "مسح الفلاتر")}</Link>
        </div>
      )}
    </nav>
  );
}

async function Board({ lang, searchParams }: { lang: Lang; searchParams: Search }) {
  const t = translator(lang);
  const f = parseFilters(await searchParams);
  await connection();
  const db = await getDb();
  const [{ jobs, more, total }, all, updated] = await Promise.all([
    listFeedJobs(db, f),
    hasFilters(f) ? countFeedJobs(db) : Promise.resolve(-1),
    lastUpdated(db),
  ]);
  const storeTotal = all === -1 ? total : all;
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long" });

  if (storeTotal === 0) {
    return (
      <div className="card empty">
        <span className="mark" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><Icon name="jobs" /></span>
        <h2>{t("No jobs here yet", "لسّا ما فيه وظائف هنا")}</h2>
        <p className="muted">{t("We add new jobs every night, so there'll be more tomorrow.", "نجيب وظائف جديدة كل ليلة، وبكرة فيه جديد إن شاء الله.")}</p>
        {isTestMode() && (
          <form action={loadSampleFeedAction} className="dev">
            <input type="hidden" name="lang" value={lang} />
            <button className="btn-text">{t("Test only: load made-up sample jobs", "للتجربة فقط: أضف وظائف تجريبية وهمية")}</button>
          </form>
        )}
      </div>
    );
  }

  return (
    <>
      {updated && (
        <p className="small muted" style={{ margin: 0 }}>
          {t("Updated ", "آخر تحديث ")}
          {dateFmt.format(updated)} · {jobsCount(lang, storeTotal)}
        </p>
      )}
      <FilterChips lang={lang} f={f} />
      {jobs.length === 0 ? (
        <div className="card empty">
          <h2>{t("No jobs match these filters", "ما فيه وظائف بهالفلاتر")}</h2>
          <p className="muted">{t("Wider filters show more jobs, and new ones arrive every night.", "توسيع الفلاتر يعرض وظائف أكثر، والجديد يوصل كل ليلة.")}</p>
          <Link className="btn btn-ghost" href={`/${lang}/board`}>{t("Clear filters", "مسح الفلاتر")}</Link>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="list" role="list" aria-label={t("Job list", "قائمة الوظائف")}>
              {jobs.map((job, i) => (
                <div role="listitem" key={job.id} style={{ display: "contents" }}>
                  <Link id={`job-${i + 1}`} className="item" href={`/${lang}/board/${job.id}${filterQuery({ ...f, page: 1 })}`}>
                    <Mark name={job.company} />
                    <span className="grow">
                      <b><bdi>{job.title}</bdi></b>
                      <span className="small muted">
                        <bdi>{job.company}</bdi> · <bdi>{locationLine(lang, job)}</bdi>
                      </span>
                      <span className="tags">
                        {job.graduate && <span className="tag fit">{t("Fits graduates", "تناسب الخريجين")}</span>}
                        <span className="tag">{postedLabel(lang, job, now)}</span>
                      </span>
                    </span>
                    <span className="chev"><Icon name="chev" /></span>
                  </Link>
                </div>
              ))}
            </div>
          </div>
          {more ? (
            <Link className="btn btn-ghost btn-block" href={`/${lang}/board${filterQuery({ ...f, page: f.page + 1 })}#job-${f.page * PAGE_SIZE + 1}`} scroll={false}>
              {t("Show more jobs", "عرض وظائف أكثر")}
            </Link>
          ) : (
            <p className="small muted" style={{ textAlign: "center" }}>{t("That's every job for these filters.", "هذي كل الوظائف بهالفلاتر.")}</p>
          )}
        </>
      )}
    </>
  );
}

function ListSkeleton({ lang }: { lang: Lang }) {
  const t = translator(lang);
  return (
    <div style={{ display: "grid", gap: ".75rem" }} aria-busy="true">
      <span className="sr-only">{t("Loading jobs", "نحمّل الوظائف")}</span>
      {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: "4.5rem" }} />)}
    </div>
  );
}

export default async function BoardPage({ params, searchParams }: PageProps<"/[lang]/board">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ar";
  const t = translator(lang);
  return (
    <>
      <PublicHeader lang={lang} title={t("Jobs", "الوظائف")} />
      <main className="content" id="main">
        <section className="hero-card" style={{ background: "var(--sky)" }}>
          <h2>{t("Gulf jobs to start your career", "وظائف في الخليج لبداية مشوارك")}</h2>
          <p style={{ margin: 0 }}>
            {t("Straight from companies' own careers pages, updated every night. You pick the job; we prepare the CV and letter.",
              "من صفحات التوظيف الرسمية للشركات، تتحدّث كل ليلة. الاختيار عليك، والسيرة والخطاب علينا.",
            )}
          </p>
        </section>
        <Suspense fallback={<ListSkeleton lang={lang} />}>
          <Board lang={lang} searchParams={searchParams} />
        </Suspense>
        <p className="small muted">
          {t("Jobs come from each company's public careers page. You apply on the company's own site.",
            "الوظائف منقولة من صفحات التوظيف العامة لكل شركة، والتقديم يكون من موقع الشركة نفسها.",
          )}
        </p>
        <LegalLinks lang={lang} />
      </main>
    </>
  );
}

import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { locationLine, postedLabel, PublicHeader } from "@/components/board-bits";
import { Icon } from "@/components/icon";
import { Mark } from "@/components/job-bits";
import { Loading } from "@/components/page";
import { currentUser } from "@/lib/auth/current";
import { getDb } from "@/lib/db";
import { jobs } from "@/lib/db/schema";
import { filterQuery, parseFilters } from "@/lib/feed/filters";
import { getFeedJob } from "@/lib/feed/store";
import { isLang, type Lang } from "@/lib/i18n";
import { ApplyButton } from "../apply-button";

type Search = Promise<Record<string, string | string[] | undefined>>;
const ar = (lang: Lang, en: string, a: string) => (lang === "ar" ? a : en);

async function Detail({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Search }) {
  // Request time: the posted label reads the clock, and "In your jobs" depends on the visitor.
  await connection();
  const [{ lang: raw, id }, sp] = await Promise.all([params, searchParams]);
  const lang: Lang = isLang(raw) ? raw : "ar";
  const db = await getDb();
  const job = await getFeedJob(db, id);
  if (!job) notFound();
  const user = await currentUser();
  const mine = user
    ? (await db.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.userId, user.id), eq(jobs.feedJobId, job.id))))[0]
    : undefined;
  const closed = Boolean(job.closedAt);
  const back = `/${lang}/board${filterQuery(parseFilters(sp))}`;

  return (
    <>
      <PublicHeader lang={lang} title={ar(lang, "Job details", "تفاصيل الوظيفة")} back={back} />
      <main className="content" id="main">
        <div className="card" style={{ display: "flex", gap: ".9rem", alignItems: "center" }}>
          <Mark name={job.company} size="3.2rem" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2><bdi>{job.title}</bdi></h2>
            <div className="muted">
              <bdi>{job.company}</bdi> · <bdi>{locationLine(lang, job)}</bdi>
            </div>
            <div style={{ display: "flex", gap: ".3rem", flexWrap: "wrap", marginTop: ".35rem" }}>
              {job.graduate && <span className="tag fit">{ar(lang, "Fits graduates", "تناسب الخريجين")}</span>}
              <span className="tag">{postedLabel(lang, job)}</span>
              {mine && <span className="tag">{ar(lang, "In your jobs", "في وظائفك")}</span>}
            </div>
            {job.graduate && <p className="small muted" style={{ margin: ".35rem 0 0" }}>{ar(lang, "A guess based on the title and description.", "تقدير مبني على المسمى والوصف.")}</p>}
          </div>
        </div>

        {closed && (
          <>
            <div className="warnbox">
              <b>{ar(lang, "No longer listed", "ما عادت معروضة")}</b>
              <p style={{ margin: ".2rem 0 0" }}>{ar(lang, "The company has taken this job off its careers page.", "الشركة شالت هالوظيفة من صفحة التوظيف حقها.")}</p>
            </div>
            <Link className="btn btn-ghost" href={`/${lang}/board`}>{ar(lang, "Browse other jobs", "عرض وظائف ثانية")}</Link>
          </>
        )}

        {!closed && !user?.onboardedAt && (
          <section className="hero-card" style={{ background: "var(--mint)" }}>
            <h2>{ar(lang, "How applying works", "كيف يصير التقديم")}</h2>
            <ol className="small" style={{ margin: 0, paddingInlineStart: "1.2rem", display: "grid", gap: ".25rem" }}>
              <li>{ar(lang, "Sign in with your mobile number.", "الدخول برقم الجوال.")}</li>
              <li>{ar(lang, "Add your CV once.", "إضافة سيرتك مرة وحدة.")}</li>
              <li>{ar(lang, "We prepare a Harvard-format CV and a cover letter for this job.", "نجهّز سيرة بصيغة هارفارد وخطاب تقديم لهالوظيفة.")}</li>
              <li>{ar(lang, "You apply on the company's site with one tap. Nothing goes out without you.", "التقديم من موقع الشركة بضغطة منك، وما يطلع شي بدونك.")}</li>
            </ol>
          </section>
        )}

        <section className="card">
          <h2>{ar(lang, "Job description", "وصف الوظيفة")}</h2>
          <p className="small" dir="auto" style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{job.description}</p>
        </section>

        <section className="card" style={{ display: "grid", gap: ".4rem" }}>
          <p className="small muted" style={{ margin: 0 }}>
            {ar(lang, "Posted on ", "منشورة في صفحة التوظيف عند ")}
            <bdi>{job.company}</bdi>
            {ar(lang, "'s careers page", "")}
          </p>
          {job.applyUrl.startsWith("http") && (
            <a className="btn-text" href={job.applyUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", gap: ".35rem", alignItems: "center", justifySelf: "start" }}>
              <Icon name="ext" />
              {ar(lang, "View the original posting", "الإعلان الأصلي")}
              <span className="sr-only">{ar(lang, "(opens in a new tab)", "(يفتح في تبويب جديد)")}</span>
            </a>
          )}
        </section>

        {!closed && (
          <div className="sticky-actions">
            <ApplyButton lang={lang} feedJobId={job.id} label={mine ? ar(lang, "View in my jobs", "عرضها في وظائفي") : ar(lang, "Apply for this job", "التقديم على الوظيفة")} />
          </div>
        )}
      </main>
    </>
  );
}

export default function BoardJobPage({ params, searchParams }: PageProps<"/[lang]/board/[id]">) {
  // The job id is only known at request time, so params are read inside the Suspense boundary.
  return (
    <Suspense fallback={<main className="content"><Loading /></main>}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

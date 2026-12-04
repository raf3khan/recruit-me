import { placeLabel } from "@/lib/app/options";
import { notFound } from "next/navigation";
import { FitTag, Mark, StatusPill, companyOf } from "@/components/job-bits";
import { Suspense } from "react";
import { Loading, Page } from "@/components/page";
import { ResumePreview } from "@/components/resume-preview";
import { requireUser } from "@/lib/auth/current";
import { getJob, NotFound } from "@/lib/app/service";
import { usageFor } from "@/lib/app/usage";
import { getDb } from "@/lib/db";
import { Icon } from "@/components/icon";
import { isLang, translator, type Lang } from "@/lib/i18n";
import { JobActions, PrepareCard } from "./job-client";
import { isTestMode } from "@/lib/mode";
import { getMailSender } from "@/lib/outreach/sender";
import { emailPanel } from "@/lib/outreach/service";
import { appUrl } from "@/lib/outreach/app-url";

async function Review({ lang, params }: { lang: Lang; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(lang);
  const t = translator(lang, user.addressForm);
  const db = await getDb();
  let row;
  try {
    row = await getJob(db, user, id);
  } catch (error) {
    if (error instanceof NotFound) notFound();
    throw error;
  }
  const { job, pack, application } = row;
  const usage = await usageFor(db, user);

  const head = (
    <div className="card" style={{ display: "flex", gap: ".9rem", alignItems: "center" }}>
      <Mark name={job.company ?? job.title} size="3.2rem" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2><span className="en">{job.title}</span></h2>
        <div className="muted">
          <bdi className="en">{companyOf(job, t)}</bdi>
          {job.location && <> · <bdi>{placeLabel(lang, job.location)}</bdi></>}
        </div>
        <div style={{ display: "flex", gap: ".3rem", flexWrap: "wrap", marginTop: ".35rem" }}>
          <FitTag fit={job.fit} t={t} />
          {application && <StatusPill status={application.status} t={t} />}
        </div>
      </div>
    </div>
  );

  if (!pack) {
    return (
      <>
        {head}
        {job.source === "feed" && job.url && <SourceLine lang={lang} company={companyOf(job, t)} url={job.url} />}
        <PrepareCard lang={lang} addressForm={user.addressForm} jobId={job.id} usage={{ left: usage.left, limit: usage.limit }} plan={user.plan} />
        <details className="card">
          <summary>{t("Job description", "وصف الوظيفة")}</summary>
          <p dir="auto" style={{ whiteSpace: "pre-wrap", marginTop: ".75rem" }} className="small">{job.description}</p>
        </details>
      </>
    );
  }

  const p = pack.pack;
  // No paid service runs here: this only reads what's stored and the caps.
  let sender = null;
  try {
    sender = getMailSender();
  } catch (error) {
    console.error("[outreach] mail sender misconfigured", error);
  }
  // Email needs a sender and a fixed public address for the opt-out link (APP_URL).
  const site = sender ? await appUrl() : null;
  const email = sender && site ? await emailPanel(db, user, job.id, true, site) : null;
  return (
    <>
      {head}
      {job.source === "feed" && job.url && <SourceLine lang={lang} company={companyOf(job, t)} url={job.url} />}
      <div className="card why">
        <div className="card-head"><h2>{t("Why it fits", "ليش تناسبك")}</h2></div>
        {p.coverage.length + p.gaps.length > 0 ? (
          <ul lang="en" dir="ltr" style={{ textAlign: "start" }}>
            {p.coverage.map((c) => <li key={c.requirement} className="ok">{c.requirement}</li>)}
            {p.gaps.map((g) => <li key={g} className="gap">{g}</li>)}
          </ul>
        ) : (
          <p className="muted">{t("No requirements matched yet.", "ما لقينا متطلبات نقارنها بملفك بعد.")}</p>
        )}
      </div>
      {p.adviceAr.length > 0 && (
        <div className="advice" lang="ar" dir="rtl">
          <b>{lang === "ar" ? "نصائح:" : <span className="en" lang="en">Tips (in Arabic):</span>}</b>
          <ul style={{ margin: ".3rem 0 0", paddingInlineStart: "1.2rem" }}>
            {p.adviceAr.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </div>
      )}
      {p.warnings.length > 0 && (
        <div className="warnbox">
          <b>{t("We removed or changed these because they aren't in your profile:", "شلنا أو عدّلنا هالأشياء لأنها مو موجودة في ملفك:")}</b>
          <ul lang="en" dir="ltr" style={{ margin: ".3rem 0 0", textAlign: "start" }}>
            {p.warnings.map((w) => <li key={w.message}>{w.message}</li>)}
          </ul>
        </div>
      )}
      <JobActions
        lang={lang}
        addressForm={user.addressForm}
        jobId={job.id}
        jobUrl={job.url}
        company={companyOf(job, t)}
        plan={user.plan}
        letter={pack.letter}
        fullName={p.resume.fullName}
        sent={Boolean(application)}
        resume={<ResumePreview doc={p.resume} />}
        email={email}
        test={isTestMode()}
        companyKnown={Boolean(job.company)}
      />
    </>
  );
}

async function JobPageBody({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ar";
  return (
    <Page lang={lang} title={lang === "ar" ? "مراجعة وإرسال" : "Review and send"} back={`/${lang}/jobs`}>
      <Review lang={lang} params={params} />
    </Page>
  );
}

/** The job id is only known at request time, so the whole page streams in. */
export default function JobPage({ params }: PageProps<"/[lang]/jobs/[id]">) {
  return (
    <Suspense fallback={<main className="content"><Loading /></main>}>
      <JobPageBody params={params} />
    </Suspense>
  );
}

/** Where a board job came from, with a link to the employer's own posting. */
function SourceLine({ lang, company, url }: { lang: Lang; company: string; url: string }) {
  const ar = lang === "ar";
  return (
    <div style={{ display: "grid", gap: ".1rem" }}>
      <p className="small muted" style={{ margin: 0 }}>
        {ar ? "منشورة في صفحة التوظيف عند " : "Posted on "}
        <bdi>{company}</bdi>
        {ar ? "" : "'s careers page"}
      </p>
      <a
        className="btn-text"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={{ minHeight: "2.75rem", display: "inline-flex", gap: ".35rem", alignItems: "center", justifySelf: "start" }}
      >
        <Icon name="ext" />
        {ar ? "الإعلان الأصلي" : "View the original posting"}
        <span className="sr-only">{ar ? "(يفتح في تبويب جديد)" : "(opens in a new tab)"}</span>
      </a>
    </div>
  );
}

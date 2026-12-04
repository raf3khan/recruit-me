import Link from "next/link";
import { Icon } from "@/components/icon";
import { Mark, StatusPill, companyOf, statusLabel } from "@/components/job-bits";
import { Page } from "@/components/page";
import { requireUser } from "@/lib/auth/current";
import { listApplications, needsFollowUp } from "@/lib/app/service";
import { getDb } from "@/lib/db";
import { daysAgo, isLang, translator, type Lang } from "@/lib/i18n";
import { followedUpAction, setStatusAction } from "../../actions";
import { CopyButton } from "./copy-button";
import { OUTREACH_RULES } from "@/lib/plan-limits";

const STATUSES = ["sent", "reply", "interview", "offer", "closed"] as const;

async function Applications({ lang }: { lang: Lang }) {
  const user = await requireUser(lang);
  const t = translator(lang, user.addressForm);
  const rows = await listApplications(await getDb(), user);
  const count = (s: string) => rows.filter((r) => r.application.status === s).length;
  const due = rows.filter((r) => needsFollowUp(r.application, new Date(), r.job.location));
  const name = user.profile?.fullName ?? "";

  if (rows.length === 0)
    return (
      <div className="card empty">
        <span className="mark" style={{ background: "var(--sky)", color: "var(--ink)" }}><Icon name="apps" /></span>
        <h2>{t("No applications yet", "ما عندك تقديمات للحين")}</h2>
        <p className="muted">{t("When you send an application, it shows up here so you can track it.", "لما ترسل تقديم، يطلع هنا عشان تتابعه.", "لما ترسلين تقديم، يطلع هنا عشان تتابعينه.")}</p>
        <Link className="btn btn-cta" href={`/${lang}/jobs`}><span className="ic"><Icon name="arrow" /></span>{t("Go to jobs", "روح للوظائف", "روحي للوظائف")}</Link>
      </div>
    );

  return (
    <>
      <div className="stats">
        {[
          [t("Sent", "انرسلت"), rows.length],
          [t("Replies", "ردود"), count("reply")],
          [t("Interviews", "مقابلات"), count("interview")],
          [t("Offers", "عروض"), count("offer")],
        ].map(([l, n]) => (
          <div className="stat" key={String(l)}><b>{n}</b><span>{l}</span></div>
        ))}
      </div>

      {due.map(({ application, job, email }) => {
        const when = application.sentAt.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
        const person = email?.name ?? null;
        const text = email?.to
          ? `${person ? `Dear ${person.split(" ")[0]},` : "Dear Hiring Team,"}\n\nI emailed you on ${when} about the ${job.title} role and wanted to follow up. I would be glad to share anything else that helps.\n\nBest regards,\n${name}`
          : `Dear Hiring Team,\n\nI applied for the ${job.title} role on ${when} and wanted to confirm my continued interest. I would be glad to share anything else that helps.\n\nBest regards,\n${name}`;
        return (
          <div className="reminder" key={application.id} style={{ display: "grid", gap: ".6rem" }}>
            <div style={{ display: "flex", gap: ".6rem", alignItems: "center" }}>
              <Icon name="bell" />
              <b>
                {t("Time to follow up with ", "وقت المتابعة مع ")}
                {person && <><bdi>{person}</bdi>{t(" at ", " في ")}</>}
                <span className="en">{companyOf(job, t)}</span>
              </b>
            </div>
            {email?.to && (
              <p className="small" style={{ margin: 0 }}>
                {t(`${OUTREACH_RULES.followUpWorkingDays} working days since your email.`, `مرّت ${OUTREACH_RULES.followUpWorkingDays} أيام عمل من إيميلك.`)}
              </p>
            )}
            <textarea className="input" lang="en" dir="ltr" defaultValue={text} style={{ minHeight: "8rem" }} aria-label={t("Follow-up message", "رسالة المتابعة")} />
            <div className="row-btns">
              <CopyButton label={t("Copy message", "انسخ الرسالة", "انسخي الرسالة")} done={t("Copied", "انسخت")} />
              <form action={followedUpAction}>
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="applicationId" value={application.id} />
                <button className="btn btn-ghost">{t("I followed up", "تابعت", "تابعت")}</button>
              </form>
              <RepliedButton lang={lang} t={t} id={application.id} company={companyOf(job, t)} />
            </div>
          </div>
        );
      })}

      <div className="card">
        <div className="list">
          {rows.map(({ application, job, email }) => (
            <div className="item" key={application.id} style={{ flexWrap: "wrap" }}>
              <Mark name={job.company ?? job.title} />
              <Link className="grow" href={`/${lang}/jobs/${job.id}`} style={{ textDecoration: "none", flexBasis: "calc(100% - 3.5rem)" }}>
                <b className="en">{job.title}</b>
                <span className="small muted"><span className="en">{companyOf(job, t)}</span> · {daysAgo(lang, application.sentAt)}</span>
              </Link>
              {email?.to && (
                <span className="tag" style={{ marginInlineStart: "3.45rem", display: "inline-flex", gap: ".3rem", alignItems: "center", maxWidth: "100%" }}>
                  <Icon name="mail" />
                  {t("By email · ", "بالإيميل · ")}
                  <bdi className="addr">{email.name ?? email.role ?? email.to}</bdi>
                </span>
              )}
              <form action={setStatusAction} style={{ display: "flex", gap: ".4rem", alignItems: "center", flexBasis: "100%", paddingInlineStart: "3.45rem" }}>
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="applicationId" value={application.id} />
                <StatusPill status={application.status} t={t} />
                <label className="sr-only" htmlFor={`st-${application.id}`}>{t("Status", "الحالة")}</label>
                <select id={`st-${application.id}`} className="input" name="status" defaultValue={application.status} style={{ width: "auto", padding: ".35rem .6rem", fontSize: ".85rem" }}>
                  {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, t)}</option>)}
                </select>
                <button className="btn-text">{t("Update", "حدّث")}</button>
              </form>
              {application.status === "sent" && (
                <div style={{ flexBasis: "100%", paddingInlineStart: "3.45rem" }}>
                  <RepliedButton lang={lang} t={t} id={application.id} company={companyOf(job, t)} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="small muted">{t("Tap \"They replied\" when you hear back. We don't read your inbox.", "إذا وصلك رد اضغط «وصلني رد». ما نقرأ بريدك.", "إذا وصلك رد اضغطي «وصلني رد». ما نقرأ بريدك.")}</p>
    </>
  );
}

/** One tap for "they replied": sets the status to Replied. */
function RepliedButton({ lang, t, id, company }: { lang: Lang; t: ReturnType<typeof translator>; id: string; company: string }) {
  return (
    <form action={setStatusAction}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="applicationId" value={id} />
      <input type="hidden" name="status" value="reply" />
      <button className="btn btn-ghost" aria-label={t(`They replied: ${company}`, `وصلني رد من ${company}`)}>
        <span className="ic"><Icon name="check" /></span>
        {t("They replied", "وصلني رد")}
      </button>
    </form>
  );
}

export default async function ApplicationsPage({ params }: PageProps<"/[lang]/applications">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ar";
  return (
    <Page lang={lang} title={lang === "ar" ? "تقديماتي" : "Applications"}>
      <Applications lang={lang} />
    </Page>
  );
}

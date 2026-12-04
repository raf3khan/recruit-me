"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import type { User } from "@/lib/db/schema";
import { OUTREACH_RULES, PLAN_LIMITS } from "@/lib/plan-limits";
import { emailsCount, packsCount, translator, type Lang } from "@/lib/i18n";
import type { AddressForm, CoverLetter } from "@/lib/tailoring/schemas";
import { prepareAction, saveLetterAction, sendAction, skipAction, type FormState } from "../../../actions";
import type { EmailPanel } from "@/lib/outreach/service";
import { emailBlock, EmailFlow, EmailOption, SentEmail } from "./email-flow";

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button, a, input")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref}>
        {children}
      </div>
    </div>
  );
}

/** Isolates a name inside a plain string (like <bdi>), so Latin names don't reorder Arabic text. */
const iso = (s: string) => `\u2068${s}\u2069`;

function SheetHead({ title, onClose, closeLabel }: { title: string; onClose: () => void; closeLabel: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
      <h2>{title}</h2>
      <button type="button" className="icon-btn" onClick={onClose} aria-label={closeLabel}>
        <Icon name="x" />
      </button>
    </div>
  );
}

export function Paywall({ lang, addressForm, reason, onClose, kind = "packs" }: { lang: Lang; addressForm: AddressForm; reason: string; onClose: () => void; kind?: "packs" | "emails" }) {
  const t = translator(lang, addressForm);
  return (
    <Sheet label={t("Go Max", "الترقية")} onClose={onClose}>
      <SheetHead title={t("Get more with Max", "تبي أكثر؟ جرّب ماكس", "تبين أكثر؟ جرّبي ماكس")} onClose={onClose} closeLabel={t("Close", "إغلاق")} />
      <div className="hero-card" style={{ background: "var(--lilac)" }}>
        <b>{reason}</b>
        <span className="small">
          {kind === "emails"
            ? t(
                `Max gives you ${emailsCount("en", PLAN_LIMITS.plus.emails)} and ${packsCount("en", PLAN_LIMITS.plus.packs)} a month, for $13 a month.`,
                `ماكس يعطيك ${emailsCount("ar", PLAN_LIMITS.plus.emails)} و${packsCount("ar", PLAN_LIMITS.plus.packs)} بالشهر، بـ 13 دولار شهرياً.`,
              )
            : t(
                `Max gives you ${packsCount("en", PLAN_LIMITS.plus.packs)} a month and sharper writing, for $13 a month.`,
                `ماكس يعطيك ${packsCount("ar", PLAN_LIMITS.plus.packs)} بالشهر وكتابة أدق، بـ 13 دولار شهرياً.`,
              )}
        </span>
      </div>
      <Link className="btn btn-cta btn-block" href={`/${lang}/plans`}>
        <span className="ic"><Icon name="star" /></span>
        {t("See Max", "شوف ماكس", "شوفي ماكس")}
      </Link>
      <button type="button" className="btn-text" onClick={onClose}>{t("Not now", "مو الحين")}</button>
    </Sheet>
  );
}

export function PrepareCard({ lang, addressForm, jobId, usage, plan }: { lang: Lang; addressForm: AddressForm; jobId: string; usage: { left: number; limit: number }; plan: User["plan"] }) {
  const t = translator(lang, addressForm);
  const [state, action, pending] = useActionState<FormState, FormData>(prepareAction, null);
  const [closed, setClosed] = useState(0);
  // Max is the top plan: at its limit there is nothing to upgrade to, so say when it resets instead.
  const out = usage.left <= 0;
  const maxedOut = (state?.limit || out) && plan === "plus";
  const showPaywall = state?.limit && !maxedOut && closed === 0;
  return (
    <form action={(f) => { setClosed(0); action(f); }} className="card" style={{ textAlign: "center", display: "grid", gap: ".7rem", justifyItems: "center" }}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="jobId" value={jobId} />
      <h2>{t("Prepare your CV and letter for this job?", "نجهّز لك سيرة وخطاب لهالوظيفة؟")}</h2>
      <p className="muted" style={{ margin: 0 }}>
        {t(
          "A Harvard-format CV that hiring systems (ATS) can read, plus a cover letter, using only what's in your profile. Takes under a minute and uses one pack.",
          "سيرة بصيغة هارفارد تقرأها أنظمة التوظيف (ATS)، وخطاب تقديم، من معلومات ملفك بس. ياخذ أقل من دقيقة ويستخدم تجهيز واحد.",
        )}
      </p>
      <div style={{ maxWidth: "20rem", width: "100%", display: "grid", gap: ".35rem" }}>
        {out ? (
          <span className="tag warn" style={{ justifySelf: "center" }}>
            {t("No packs left this month. They renew on the 1st.", "خلص رصيدك هالشهر. يتجدد أول الشهر.")}
          </span>
        ) : (
          <span className="small">
            {t(`${usage.left} of ${packsCount("en", usage.limit)} left this month`, `باقي لك ${usage.left} من ${packsCount("ar", usage.limit)} هالشهر`)}
          </span>
        )}
        <div
          className="meter"
          role="progressbar"
          aria-label={t("Packs left this month", "التجهيزات الباقية هالشهر")}
          aria-valuemin={0}
          aria-valuemax={usage.limit}
          aria-valuenow={usage.left}
          aria-valuetext={t(`${usage.left} of ${usage.limit} left`, `باقي ${usage.left} من ${usage.limit}`)}
        >
          <span style={{ width: `${Math.min(100, (usage.left / Math.max(1, usage.limit)) * 100)}%` }} />
        </div>
      </div>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.limit && plan === "plus" && (
        <p className="error" role="alert">
          {t("You've used all your packs this month. They reset on the 1st.", "استخدمت كل رصيدك هالشهر. يتجدد أول الشهر.", "استخدمتِ كل رصيدك هالشهر. يتجدد أول الشهر.")}
        </p>
      )}
      {/* Sticky above the tab bar so the main action stays in thumb reach on short phones. */}
      <div className="sticky-actions" style={{ width: "100%" }}>
        <button className="btn btn-cta" disabled={pending || Boolean(maxedOut)}>
          <span className="ic">{pending ? <span className="spin" /> : <Icon name="spark" />}</span>
          {pending ? t("Preparing…", "نجهّز…") : t("Prepare my CV and letter", "جهّز سيرتي وخطابي", "جهّزي سيرتي وخطابي")}
        </button>
      </div>
      {pending && (
        <p className="small muted" role="status" style={{ margin: 0 }}>
          {t("Stay here; the page updates by itself.", "خلّك هنا، الصفحة تتحدّث لحالها.", "خلّيك هنا، الصفحة تتحدّث لحالها.")}
        </p>
      )}
      {showPaywall && (
        <Paywall
          lang={lang}
          addressForm={addressForm}
          reason={t("You've used all your packs this month.", "استخدمت كل رصيدك هالشهر.", "استخدمتِ كل رصيدك هالشهر.")}
          onClose={() => setClosed(1)}
        />
      )}
    </form>
  );
}

type Method = "site" | "email" | "word";

export function JobActions(props: {
  lang: Lang;
  addressForm: AddressForm;
  jobId: string;
  jobUrl: string | null;
  company: string;
  plan: User["plan"];
  letter: CoverLetter;
  fullName: string;
  sent: boolean;
  resume: ReactNode;
  /** Null when no mail sender is set up yet: the email option shows "coming soon". */
  email: EmailPanel | null;
  test: boolean;
  companyKnown: boolean;
}) {
  const { lang, addressForm, jobId, jobUrl, company, letter, fullName, sent, email, test, plan } = props;
  const t = translator(lang, addressForm);
  const [tab, setTab] = useState<"resume" | "letter">("resume");
  const [sheet, setSheet] = useState<null | "send" | "confirm" | "paywall" | "email">(null);
  const [toast, setToast] = useState<false | string>(false);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const [method, setMethod] = useState<Method>(jobUrl ? "site" : "word");
  const [sending, startSending] = useTransition();
  const [sendError, setSendError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const letterForm = useRef<HTMLFormElement>(null);

  const docx = (kind: "resume" | "letter") => `/api/jobs/${jobId}/docx?kind=${kind}`;

  const record = (form: FormData) => {
    startSending(async () => {
      const result = await sendAction(null, form);
      if (result?.limit) setSheet("paywall");
      else if (result?.error) setSendError(result.error);
      else {
        setSheet(null);
        setToast(t("Marked as sent. We'll remind you in 5 days.", "انسجل كمُرسل، ونذكّرك بعد 5 أيام."));
      }
    });
  };

  const confirm = (form: FormData) => {
    setSendError(null);
    if (method === "email" && email) {
      // Free at its monthly limit sees the paywall; nothing is looked up.
      if (email.usage.left <= 0 && plan !== "plus" && email.draft?.status !== "draft") setSheet("paywall");
      else setSheet("email");
      return;
    }
    if (method === "site" && jobUrl) {
      // Only opens the employer's page. Nothing is recorded until the candidate says they submitted.
      window.open(jobUrl, "_blank", "noopener");
      setSheet("confirm");
      return;
    }
    if (method === "word") {
      // Anchors with `download` save the files without navigating away from the page.
      for (const kind of ["resume", "letter"] as const) {
        const a = document.createElement("a");
        a.href = docx(kind);
        a.download = "";
        document.body.append(a);
        a.click();
        a.remove();
      }
    }
    record(form);
  };

  useEffect(() => {
    if (sheet === "confirm") confirmHeading.current?.focus();
  }, [sheet]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const wordChips = (
    <div style={{ display: "grid", gap: ".35rem" }}>
      <p className="small muted" style={{ margin: 0 }}>{t("Word files to attach", "ملفات الوورد للإرفاق")}</p>
      <div className="chips">
        <a className="chip" href={docx("resume")} download><Icon name="doc" />{t("Resume (Word)", "السيرة (وورد)")}</a>
        <a className="chip" href={docx("letter")} download><Icon name="doc" />{t("Letter (Word)", "الخطاب (وورد)")}</a>
      </div>
    </div>
  );

  return (
    <>
      <div className="card">
        <div className="card-head">
          <div className="seg" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "resume"} onClick={() => setTab("resume")}>{t("Resume", "السيرة")}</button>
            <button type="button" role="tab" aria-selected={tab === "letter"} onClick={() => setTab("letter")}>{t("Letter", "الخطاب")}</button>
          </div>
          <a className="btn-text" href={docx(tab)}>{t("Word file", "ملف وورد")}</a>
        </div>
        <div hidden={tab !== "resume"}>
          <p className="small muted" style={{ marginTop: 0 }}>
            {t(
              "Harvard format: one column, no tables or images, easy for hiring systems (ATS) to read. The Word file is A4 in Times New Roman.",
              "صيغة هارفارد: عمود واحد بدون جداول أو صور، تقرأها أنظمة التوظيف (ATS) بسهولة. ملف الوورد مقاس A4 بخط Times New Roman.",
            )}
          </p>
          {props.resume}
        </div>
        <form
          hidden={tab !== "letter"}
          ref={letterForm}
          action={async (f) => { await saveLetterAction(f); setSaved(true); }}
          className="letter"
          lang="en"
          onChange={() => setSaved(false)}
        >
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="jobId" value={jobId} />
          <p className="small muted" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} style={{ textAlign: "start" }}>
            {t("Edit any paragraph, then save. We never add facts that aren't in your profile.", "عدّل أي فقرة ثم احفظ. ما نضيف معلومة مو في ملفك.", "عدّلي أي فقرة ثم احفظي. ما نضيف معلومة مو في ملفك.")}
          </p>
          <input className="input" name="greeting" defaultValue={letter.greeting} aria-label="Greeting" />
          {letter.paragraphs.map((p, i) => (
            <textarea key={i} className="input" name="paragraph" defaultValue={p} aria-label={`Paragraph ${i + 1}`} />
          ))}
          <input className="input" name="closing" defaultValue={letter.closing} aria-label="Closing" />
          <p>{fullName}</p>
          <div className="row-btns" dir={lang === "ar" ? "rtl" : "ltr"}>
            <button className="btn btn-ghost">{t("Save letter", "احفظ الخطاب", "احفظي الخطاب")}</button>
            {saved && <span className="small muted" role="status">{t("Saved", "انحفظ")}</span>}
          </div>
        </form>
      </div>

      {email && <SentEmail lang={lang} addressForm={addressForm} panel={email} test={test} />}

      {sent ? (
        <div className="sticky-actions">
          <Link className="btn btn-ghost" href={`/${lang}/applications`}>{t("View in Applications", "شوفها في تقديماتي", "شوفيها في تقديماتي")}</Link>
        </div>
      ) : (
        <div className="sticky-actions">
          <form action={skipAction} style={{ flex: 1, display: "flex" }}>
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="jobId" value={jobId} />
            <button className="btn btn-ghost" style={{ flex: 1 }}>{t("Skip", "تخطي")}</button>
          </form>
          <button
            type="button"
            className="btn btn-cta"
            onClick={() => {
              letterForm.current?.requestSubmit();
              setSheet("send");
            }}
          >
            <span className="ic"><Icon name="send" /></span>
            {t("Send application", "أرسل التقديم", "أرسلي التقديم")}
          </button>
        </div>
      )}

      {sheet === "send" && (
        <Sheet label={t("Send", "إرسال")} onClose={() => setSheet(null)}>
          <form action={confirm} style={{ display: "grid", gap: "1rem" }}>
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="jobId" value={jobId} />
            <input type="hidden" name="method" value={method} />
            <SheetHead title={props.companyKnown ? t(`Send to ${iso(company)}`, `إرسال إلى ${iso(company)}`) : t("Send your application", "أرسل طلبك", "أرسلي طلبك")} onClose={() => setSheet(null)} closeLabel={t("Close", "إغلاق")} />
            <p className="muted small">
              {t("Choose how to send. Nothing goes out until you confirm.", "اختر طريقة الإرسال. ما يطلع شي إلا لما تأكد.", "اختاري طريقة الإرسال. ما يطلع شي إلا لما تأكدين.")}
            </p>
            {jobUrl && (
              <button type="button" className="option" aria-pressed={method === "site"} onClick={() => setMethod("site")}>
                <span className="oi"><Icon name="ext" /></span>
                <span style={{ flex: 1 }}>
                  <b>{t("Apply on the company site", "قدّم من موقع الشركة", "قدّمي من موقع الشركة")}</b>
                  <span className="small muted" style={{ display: "block" }}>{t("We open the company's apply page. Attach the Word files there.", "نفتح صفحة التقديم عند الشركة، وترفق ملفات الوورد هناك.", "نفتح صفحة التقديم عند الشركة، وترفقين ملفات الوورد هناك.")}</span>
                </span>
              </button>
            )}
            <button type="button" className="option" aria-pressed={method === "word"} onClick={() => setMethod("word")}>
              <span className="oi"><Icon name="doc" /></span>
              <span style={{ flex: 1 }}>
                <b>{t("Download Word files", "حمّل ملفات وورد", "حمّلي ملفات وورد")}</b>
                <span className="small muted" style={{ display: "block" }}>{t("and apply yourself", "وقدّم بنفسك", "وقدّمي بنفسك")}</span>
              </span>
            </button>
            <EmailOption lang={lang} t={t} panel={email} plan={plan} pressed={method === "email"} onPick={() => setMethod("email")} />
            {sendError && <p className="error" role="alert">{sendError}</p>}
            <button className="btn btn-cta btn-block" disabled={sending || (method === "email" && (!email || Boolean(emailBlock(email, plan))))}>
              <span className="ic">{sending ? <span className="spin" /> : <Icon name={method === "site" ? "ext" : method === "email" ? "mail" : "doc"} />}</span>
              {method === "site"
                ? t("Open the company site", "افتح موقع الشركة", "افتحي موقع الشركة")
                : method === "email"
                  ? email?.draft?.status === "draft"
                    ? t("Open the draft", "افتح المسودة", "افتحي المسودة")
                    : t("Find a contact", "دوّر على جهة تواصل", "دوّري على جهة تواصل")
                  : t("Download the files", "حمّل الملفات", "حمّلي الملفات")}
            </button>
            <p className="small muted">
              {method === "email"
                ? t("Looking doesn't use your emails. Only sending does.", "البحث ما ينقص من رصيد إيميلاتك، الإرسال بس.")
                : method === "site"
                ? t("Nothing is recorded until you tell us you've submitted.", "ما نسجّل شي إلا لما تأكد إنك قدّمت.", "ما نسجّل شي إلا لما تأكدين إنك قدّمتِ.")
                : t("We'll mark it as sent and remind you to follow up in 5 days.", "نسجّله كمُرسل ونذكّرك بالمتابعة بعد 5 أيام.")}
            </p>
          </form>
        </Sheet>
      )}
      {sheet === "confirm" && (
        <div className="backdrop" onClick={(e) => e.target === e.currentTarget && setSheet(null)} onKeyDown={(e) => e.key === "Escape" && setSheet(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="did-submit">
            <form action={record} style={{ display: "grid", gap: "1rem" }}>
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="jobId" value={jobId} />
              <input type="hidden" name="method" value="site" />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                <h2 id="did-submit" tabIndex={-1} ref={confirmHeading}>
                  {t("Did you submit it on ", "قدّمت في موقع ", "قدّمتِ في موقع ")}
                  <bdi>{company}</bdi>
                  {t("'s site?", "؟")}
                </h2>
                <button type="button" className="icon-btn" onClick={() => setSheet(null)} aria-label={t("Not yet", "لسّا")}>
                  <Icon name="x" />
                </button>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                {t(
                  "We opened the apply page in a new tab. Once you've submitted, come back and confirm.",
                  "فتحنا صفحة التقديم في تبويب جديد. إذا خلصت ارجع هنا وأكّد.",
                  "فتحنا صفحة التقديم في تبويب جديد. إذا خلصتِ ارجعي هنا وأكّدي.",
                )}
              </p>
              {wordChips}
              {jobUrl && (
                <a className="btn-text" href={jobUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", gap: ".35rem", alignItems: "center", justifySelf: "start" }}>
                  <Icon name="ext" />
                  {t("Open the apply page again", "افتح صفحة التقديم مرة ثانية", "افتحي صفحة التقديم مرة ثانية")}
                  <span className="sr-only">{t("(opens in a new tab)", "(يفتح في تبويب جديد)")}</span>
                </a>
              )}
              {sendError && <p className="error" role="alert">{sendError}</p>}
              <button className="btn btn-cta btn-block" disabled={sending}>
                <span className="ic">{sending ? <span className="spin" /> : <Icon name="check" />}</span>
                {t("Yes, mark as sent", "إيه، سجّله كمُرسل", "إيه، سجّليه كمُرسل")}
              </button>
              <button type="button" className="btn btn-ghost btn-block" onClick={() => setSheet(null)}>{t("Not yet", "لسّا")}</button>
              <p className="small muted" style={{ margin: 0 }}>{t("We'll remind you to follow up in 5 days.", "نذكّرك بالمتابعة بعد 5 أيام.")}</p>
            </form>
          </div>
        </div>
      )}
      {sheet === "email" && email && (
        <Sheet label={t("Email", "إيميل")} onClose={() => setSheet(null)}>
          <EmailFlow
            lang={lang}
            addressForm={addressForm}
            jobId={jobId}
            company={company}
            companyKnown={props.companyKnown}
            jobUrl={jobUrl}
            plan={plan}
            panel={email}
            test={test}
            onClose={() => setSheet(null)}
            onBackToMethods={(m) => {
              if (m) setMethod(m);
              setSheet("send");
            }}
            onPaywall={() => setSheet("paywall")}
            onSent={(name) => {
              setSheet(null);
              setToast(
                test
                  ? t("Test mode: saved to the test outbox, not really sent.", "وضع الاختبار: انحفظ في الصندوق التجريبي وما انرسل فعلياً.")
                  : t(
                      `Sent to ${iso(name)}. We'll remind you to follow up in ${OUTREACH_RULES.followUpWorkingDays} working days.`,
                      `انرسل إلى ${iso(name)}، ونذكّرك بالمتابعة بعد ${OUTREACH_RULES.followUpWorkingDays} أيام عمل.`,
                    ),
              );
            }}
          />
        </Sheet>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {sheet === "paywall" && (
        <Paywall
          lang={lang}
          addressForm={addressForm}
          reason={t("You've used all your emails this month.", "استخدمت كل إيميلاتك هالشهر.", "استخدمتِ كل إيميلاتك هالشهر.")}
          onClose={() => setSheet(null)}
          kind="emails"
        />
      )}
    </>
  );
}

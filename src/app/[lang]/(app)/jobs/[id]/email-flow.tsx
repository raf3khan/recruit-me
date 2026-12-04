"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { EmailText } from "@/components/email-text";
import { emailsCount, translator, type Lang } from "@/lib/i18n";
import { OUTREACH_RULES } from "@/lib/plan-limits";
import type { User } from "@/lib/db/schema";
import type { ContactOption, ContactResult, EmailPanel } from "@/lib/outreach/service";
import type { AddressForm } from "@/lib/tailoring/schemas";
import {
  connectMockInboxAction,
  draftOutreachAction,
  findContactsAction,
  saveOutreachAction,
  sendOutreachAction,
  type OutreachResult,
} from "../../../outreach-actions";

/**
 * The email steps of the send sheet (design E1-E5). Looking up contacts and drafting run only
 * from the candidate's taps; the only tap that sends is "Send from my inbox".
 */

type T = ReturnType<typeof translator>;
type Step = "finding" | "pick" | "draft" | "connect";

const wordsIn = (body: string) => {
  const parts = body.trim().split(/\n\s*\n/);
  const rest = parts.length > 1 && /^(dear|hi|hello)\b/i.test(parts[0]) ? parts.slice(1) : parts;
  return (rest.join(" ").match(/\S+/g) ?? []).length;
};

function hostPath(url: string): string {
  try {
    const u = new URL(url);
    // The host is never cut; only a long path is shortened.
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname === "/" ? "" : u.pathname;
    return path.length > 18 ? `${host}${path.slice(0, 8)}…${path.slice(-8)}` : `${host}${path}`;
  } catch {
    return url;
  }
}

/** Why the email option can't be used right now, or null. */
export function emailBlock(panel: EmailPanel, plan: User["plan"]): "off" | "month_max" | "day_send" | "day_lookup" | null {
  if (panel.off) return "off";
  if (panel.draft?.status === "draft") return panel.usage.today >= OUTREACH_RULES.dailyNew ? "day_send" : null;
  if (panel.usage.left <= 0 && plan === "plus") return "month_max";
  if (panel.usage.today >= OUTREACH_RULES.dailyNew) return "day_send";
  // Reaching today's lookups doesn't block: the job post and cached companies still work.
  return null;
}

export function blockText(t: T, block: ReturnType<typeof emailBlock>): string | null {
  const day = OUTREACH_RULES.dailyNew;
  switch (block) {
    case "month_max":
      return t("Your emails are used up this month. They renew on the 1st.", "خلصت إيميلاتك هالشهر. تتجدد أول الشهر.");
    case "day_send":
      return t(
        `You've sent ${day} emails today, the daily limit. You can send more tomorrow.`,
        `أرسلت ${day} إيميلات اليوم، وهذا الحد اليومي. تقدر ترسل بكرة.`,
        `أرسلتِ ${day} إيميلات اليوم، وهذا الحد اليومي. تقدرين ترسلين بكرة.`,
      );
    case "day_lookup":
      return t(
        `You've looked up ${OUTREACH_RULES.lookupsPerDay} companies today, the daily limit. Try again tomorrow.`,
        `دوّرت على ${OUTREACH_RULES.lookupsPerDay} شركات اليوم، وهذا الحد. جرّب بكرة.`,
        `دوّرتِ على ${OUTREACH_RULES.lookupsPerDay} شركات اليوم، وهذا الحد. جرّبي بكرة.`,
      );
    default:
      return null;
  }
}

/** The email option in step A of the send sheet. */
export function EmailOption({ lang, t, panel, plan, pressed, onPick }: { lang: Lang; t: T; panel: EmailPanel | null; plan: User["plan"]; pressed: boolean; onPick: () => void }) {
  if (!panel?.available) {
    return (
      <button type="button" className="option" disabled aria-disabled="true">
        <span className="oi"><Icon name="mail" /></span>
        <span style={{ flex: 1 }}>
          <b>{t("Email someone who can hire", "أرسل إيميل لأحد يقدر يوظّفك", "أرسلي إيميل لأحد يقدر يوظّفك")}</b>
          <span className="small muted" style={{ display: "block" }}>{t("From your own inbox. Coming soon.", "من بريدك أنت. قريباً.", "من بريدك أنتِ. قريباً.")}</span>
        </span>
        <span className="tag">{t("Soon", "قريباً")}</span>
      </button>
    );
  }
  if (panel.off) {
    return (
      <button type="button" className="option" disabled aria-disabled="true">
        <span className="oi"><Icon name="mail" /></span>
        <span style={{ flex: 1 }}>
          <b>{t("Email someone who can hire", "أرسل إيميل لأحد يقدر يوظّفك", "أرسلي إيميل لأحد يقدر يوظّفك")}</b>
          <span className="small muted" style={{ display: "block" }}>
            {t("Email isn't available for this company. Apply on their site.", "ما نوفّر الإيميل لهالشركة. قدّم من موقعهم.", "ما نوفّر الإيميل لهالشركة. قدّمي من موقعهم.")}
          </span>
        </span>
        <span className="tag">{t("Not available", "مو متاح")}</span>
      </button>
    );
  }
  const block = emailBlock(panel, plan);
  const { left, limit } = panel.usage;
  return (
    <button type="button" className="option" aria-pressed={pressed} onClick={onPick}>
      <span className="oi"><Icon name="mail" /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>{t("Email someone who can hire", "أرسل إيميل لأحد يقدر يوظّفك", "أرسلي إيميل لأحد يقدر يوظّفك")}</b>
        <span className="small muted" style={{ display: "block" }}>
          {panel.draft?.status === "draft" ? (
            <>
              {t("Draft ready for ", "عندك مسودة جاهزة إلى ")}
              <bdi>{panel.draft.toName ?? panel.draft.to}</bdi>
            </>
          ) : (
            t(
              "We look for published emails and draft a short English email. You send it from your own inbox.",
              "ندوّر على إيميلات منشورة ونكتب لك إيميل قصير بالإنجليزي، وأنت ترسله من بريدك.",
              "ندوّر على إيميلات منشورة ونكتب لك إيميل قصير بالإنجليزي، وأنتِ ترسلينه من بريدك.",
            )
          )}
        </span>
        {block ? (
          <span className="tag warn" style={{ marginTop: ".3rem" }}>{blockText(t, block)}</span>
        ) : (
          <span className="small" style={{ display: "block", marginTop: ".2rem" }}>
            {t(`${left} of ${emailsCount("en", limit)} left this month`, `باقي لك ${left} من ${emailsCount(lang, limit)} هالشهر`)}
          </span>
        )}
      </span>
    </button>
  );
}

function StepHead({ t, title, onBack, onClose, headRef }: { t: T; title: string; onBack: () => void; onClose: () => void; headRef: React.RefObject<HTMLHeadingElement | null> }) {
  return (
    <div className="sheet-head">
      <button type="button" className="icon-btn" onClick={onBack} aria-label={t("Back", "رجوع")}>
        <Icon name="back" />
      </button>
      <h2 id="email-step" tabIndex={-1} ref={headRef}>{title}</h2>
      <button type="button" className="icon-btn" onClick={onClose} aria-label={t("Close", "إغلاق")}>
        <Icon name="x" />
      </button>
    </div>
  );
}

function refusalText(t: T, reason: Exclude<OutreachResult, { ok: true }>["reason"], plan: User["plan"]): string {
  switch (reason) {
    case "recipient_busy":
      return t(
        "This person already got a lot of candidate emails this month. Choose another contact or apply on the site.",
        "هالشخص وصلته إيميلات كثيرة من باحثين هالشهر. اختر جهة ثانية أو قدّم من الموقع.",
        "هالشخص وصلته إيميلات كثيرة من باحثين هالشهر. اختاري جهة ثانية أو قدّمي من الموقع.",
      );
    case "suppressed":
      return t(
        "This address asked not to get candidate emails. Choose another contact.",
        "صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختر جهة ثانية.",
        "صاحب هالعنوان طلب ما توصله إيميلات من باحثين. اختاري جهة ثانية.",
      );
    case "daily_cap":
      return blockText(t, "day_send")!;
    case "limit":
      return plan === "plus" ? blockText(t, "month_max")! : t("You've used all your emails this month.", "استخدمت كل إيميلاتك هالشهر.", "استخدمتِ كل إيميلاتك هالشهر.");
    case "outreach_off":
      return t("Email isn't available for this company. Apply on their site.", "ما نوفّر الإيميل لهالشركة. قدّم من موقعهم.", "ما نوفّر الإيميل لهالشركة. قدّمي من موقعهم.");
    case "empty":
      return t("Add a subject and a message first.", "اكتب الموضوع والرسالة أول.", "اكتبي الموضوع والرسالة أول.");
    default:
      return t("It didn't send, and nothing went out. Try again.", "ما انرسل، وما طلع شي. جرّب مرة ثانية.", "ما انرسل، وما طلع شي. جرّبي مرة ثانية.");
  }
}

export function EmailFlow(props: {
  lang: Lang;
  addressForm: AddressForm;
  jobId: string;
  company: string;
  /** False when the job names no company: copy then talks about the job post instead. */
  companyKnown: boolean;
  jobUrl: string | null;
  plan: User["plan"];
  panel: EmailPanel;
  test: boolean;
  onClose: () => void;
  onBackToMethods: (method?: "site" | "word") => void;
  onSent: (name: string) => void;
  onPaywall: () => void;
}) {
  const { lang, addressForm, jobId, company, companyKnown, jobUrl, plan, panel, test, onClose, onBackToMethods, onSent, onPaywall } = props;
  const t = translator(lang, addressForm);
  const draft = panel.draft?.status === "draft" ? panel.draft : null;
  const [step, setStep] = useState<Step>(draft ? "draft" : "finding");
  const [found, setFound] = useState<ContactResult | null>(null);
  const [findFailed, setFindFailed] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [savedNote, setSavedNote] = useState(false);
  const [busy, start] = useTransition();
  const headRef = useRef<HTMLHeadingElement>(null);

  // A fresh draft arrives through the refreshed panel; show it (state adjusted during render).
  const draftKey = draft ? `${draft.to}\n${draft.subject}\n${draft.body}` : "";
  const [seenDraft, setSeenDraft] = useState(draftKey);
  if (draftKey !== seenDraft) {
    setSeenDraft(draftKey);
    if (draft) {
      setSubject(draft.subject);
      setBody(draft.body);
    }
  }

  useEffect(() => {
    headRef.current?.focus();
  }, [step]);
  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const lookup = () =>
    start(async () => {
      const r = await findContactsAction(lang, jobId);
      if (!r.ok) {
        setFindFailed(true);
        return;
      }
      setFound(r.result);
      setChoice(r.result.contacts[0]?.id ?? null);
      setStep("pick");
    });

  const find = () => {
    setFindFailed(false);
    setStep("finding");
    lookup();
  };

  // Opening the email step is the candidate's tap on "Find a contact": look up once.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || draft) return;
    started.current = true;
    lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const makeDraft = () => {
    if (!choice) return;
    setError(null);
    start(async () => {
      const r = await draftOutreachAction(lang, jobId, choice);
      if (!r.ok) {
        setError(r.reason === "suppressed" ? refusalText(t, "suppressed", plan) : t("We couldn't write the draft. Try again.", "ما قدرنا نكتب المسودة. جرّب مرة ثانية.", "ما قدرنا نكتب المسودة. جرّبي مرة ثانية."));
        return;
      }
      setStep("draft");
    });
  };

  const save = () => {
    setError(null);
    start(async () => {
      const r = await saveOutreachAction(lang, jobId, subject, body);
      if (!r.ok) setError(refusalText(t, r.reason, plan));
      else setSavedNote(true);
    });
  };

  const send = () => {
    setError(null);
    if (!panel.connection) {
      setStep("connect");
      return;
    }
    start(async () => {
      const r = await sendOutreachAction(lang, jobId, subject, body);
      if (r.ok) {
        onSent(panel.draft?.toName ?? panel.draft?.to ?? "");
        return;
      }
      if (r.reason === "limit" && plan !== "plus") onPaywall();
      else if (r.reason === "not_connected") setStep("connect");
      else setError(refusalText(t, r.reason, plan));
    });
  };

  const connect = () => {
    setError(null);
    start(async () => {
      const r = await connectMockInboxAction(lang);
      if (!r.ok) setError(t("We couldn't connect it. Try again.", "ما قدرنا نوصّل البريد. جرّب مرة ثانية.", "ما قدرنا نوصّل البريد. جرّبي مرة ثانية."));
      else setStep("draft");
    });
  };

  const close = () => {
    // Closing keeps the candidate's edits, as the letter does.
    if (step === "draft" && draft && (subject !== draft.subject || body !== draft.body)) void saveOutreachAction(lang, jobId, subject, body);
    onClose();
  };

  if (step === "finding") {
    return (
      <>
        <StepHead t={t} title={t("Finding a contact", "ندوّر على جهة تواصل")} onBack={() => onBackToMethods()} onClose={close} headRef={headRef} />
        {findFailed ? (
          <>
            <p className="error" role="alert">{t("We couldn't finish looking. Try again.", "ما قدرنا نكمّل البحث. جرّب مرة ثانية.", "ما قدرنا نكمّل البحث. جرّبي مرة ثانية.")}</p>
            <button type="button" className="btn btn-ghost btn-block" onClick={find}>{t("Try again", "جرّب مرة ثانية", "جرّبي مرة ثانية")}</button>
          </>
        ) : (
          <>
            <p role="status" style={{ margin: 0 }}>
              {companyKnown ? (
                <>
                  {t("Looking for emails published by ", "ندوّر على إيميلات منشورة في صفحات ")}
                  <bdi>{company}</bdi>
                  {"…"}
                </>
              ) : (
                t("Looking for emails published in the job post…", "ندوّر على إيميلات منشورة في إعلان الوظيفة…")
              )}
            </p>
            <div style={{ display: "grid", gap: ".6rem" }} aria-hidden="true">
              {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: "4.5rem" }} />)}
            </div>
          </>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          {t("We only use emails the company published. We never guess an address.", "نستخدم بس الإيميلات اللي نشرتها الشركة، وما نخمّن أي عنوان.")}
        </p>
      </>
    );
  }

  if (step === "pick" && found) {
    const careersOnly = found.contacts.length > 0 && found.contacts.every((c) => c.kind === "role_inbox");
    if (found.contacts.length === 0) {
      return (
        <>
          <StepHead t={t} title={t("Who should get it?", "لمين ترسل؟", "لمين ترسلين؟")} onBack={() => onBackToMethods()} onClose={close} headRef={headRef} />
          <div className="empty" style={{ display: "grid", gap: ".5rem", justifyItems: "center", textAlign: "center" }}>
            <span className="mark" style={{ background: "var(--sky)" }}><Icon name="mail" /></span>
            <h3 style={{ margin: 0 }}>{t("No published email found", "ما لقينا إيميل منشور")}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {companyKnown ? (
                <>
                  <bdi>{company}</bdi>
                  {t(" hasn't published a hiring email we can use.", " ما نشرت إيميل توظيف نقدر نستخدمه.")}
                </>
              ) : (
                t("The job post has no hiring email we can use.", "إعلان الوظيفة ما فيه إيميل توظيف نقدر نستخدمه.")
              )}
              {jobUrl
                ? t(" Applying on their site is a great option.", " التقديم من موقعهم خيار ممتاز.")
                : t(" The Word files are ready for you to apply yourself.", " ملفات الوورد جاهزة تقدّم فيها بنفسك.", " ملفات الوورد جاهزة تقدّمين فيها بنفسك.")}
            </p>
            {found.lookupLimited && <p className="small muted" style={{ margin: 0 }}>{blockText(t, "day_lookup")}</p>}
          </div>
          <div className="sheet-foot">
            {jobUrl ? (
              <button type="button" className="btn btn-cta btn-block" onClick={() => onBackToMethods("site")}>
                <span className="ic"><Icon name="ext" /></span>
                {t("Apply on the company site", "قدّم من موقع الشركة", "قدّمي من موقع الشركة")}
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => onBackToMethods("word")}>
                {t("Download Word files", "حمّل ملفات وورد", "حمّلي ملفات وورد")}
              </button>
            )}
          </div>
        </>
      );
    }
    return (
      <>
        <StepHead t={t} title={t("Who should get it?", "لمين ترسل؟", "لمين ترسلين؟")} onBack={() => onBackToMethods()} onClose={close} headRef={headRef} />
        {careersOnly && (
          <div className="reminder intent" role="note">
            <p className="small" style={{ margin: 0 }}>
              {t("We didn't find a named person. This is the careers email ", "ما لقينا اسم شخص منشور. هذا إيميل التوظيف اللي نشرته ")}
              <bdi>{company}</bdi>
              {t(" published.", ".")}
            </p>
          </div>
        )}
        <fieldset className="contacts" aria-labelledby="email-step">
          {found.contacts.map((c: ContactOption) => (
            <div className="contact" key={c.id}>
              <label className="option">
                <input type="radio" name="contactId" value={c.id} checked={choice === c.id} onChange={() => setChoice(c.id)} />
                <span className="oi"><Icon name={c.kind === "person" ? "user" : "mail"} /></span>
                <span style={{ flex: 1, minWidth: 0, display: "grid", gap: ".1rem" }}>
                  <b><bdi>{c.name ?? c.role ?? (c.kind === "role_inbox" ? t("Careers inbox", "إيميل التوظيف") : c.email.split("@")[0])}</bdi></b>
                  {c.name && c.role && <span className="small muted"><bdi>{c.role}</bdi></span>}
                  <span className="small"><bdi dir="ltr" className="addr"><EmailText email={c.email} /></bdi></span>
                </span>
                {c.kind === "role_inbox" && (c.name || c.role) && <span className="tag">{t("Careers inbox", "إيميل التوظيف")}</span>}
              </label>
              {/^https?:\/\//.test(c.sourceUrl) ? (
                <a className="btn-text src" href={c.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <Icon name="ext" />
                  {t("Published on ", "منشور في ")}
                  <bdi dir="ltr">{hostPath(c.sourceUrl)}</bdi>
                  <span className="sr-only">{t("(opens in a new tab)", "(يفتح في تبويب جديد)")}</span>
                </a>
              ) : (
                <span className="small muted" style={{ paddingInlineStart: ".2rem" }}>{t("Published in the job post", "منشور في إعلان الوظيفة")}</span>
              )}
            </div>
          ))}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sheet-foot">
          <button type="button" className="btn btn-cta btn-block" disabled={busy || !choice} onClick={makeDraft}>
            <span className="ic">{busy ? <span className="spin" /> : <Icon name="spark" />}</span>
            {busy ? t("Writing your email…", "نكتب الإيميل…") : t("Draft the email", "جهّز المسودة", "جهّزي المسودة")}
          </button>
        </div>
      </>
    );
  }

  if (step === "connect") {
    return (
      <>
        <StepHead t={t} title={t("Connect your inbox", "وصّل بريدك", "وصّلي بريدك")} onBack={() => go("draft")} onClose={close} headRef={headRef} />
        <p className="muted" style={{ margin: 0 }}>
          {t(
            "You send from your own address, so replies come straight to you. We only ask permission to send: we don't read your inbox or see your password.",
            "ترسل من عنوانك أنت، فالردود توصلك على طول. نطلب إذن الإرسال بس: ما نقرأ بريدك وما نشوف كلمة المرور.",
            "ترسلين من عنوانك أنتِ، فالردود توصلك على طول. نطلب إذن الإرسال بس: ما نقرأ بريدك وما نشوف كلمة المرور.",
          )}
        </p>
        {["Gmail", "Outlook"].map((name) => (
          <button key={name} type="button" className="option" disabled aria-disabled="true">
            <span className="oi"><Icon name="mail" /></span>
            <span style={{ flex: 1 }}>
              <b><bdi>{name}</bdi></b>
              <span className="small muted" style={{ display: "block" }}>{t("Coming soon", "قريباً")}</span>
            </span>
            <span className="tag">{t("Soon", "قريباً")}</span>
          </button>
        ))}
        {test && (
          <button type="button" className="option" onClick={connect} disabled={busy}>
            <span className="oi">{busy ? <span className="spin" /> : <Icon name="lock" />}</span>
            <span style={{ flex: 1 }}>
              <b>{t("Test inbox", "بريد تجريبي")}</b>
              <span className="small muted" style={{ display: "block" }}>{t("Test mode only", "لوضع الاختبار بس")}</span>
            </span>
          </button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </>
    );
  }

  // step === "draft"
  const words = wordsIn(body);
  const [min, max] = OUTREACH_RULES.draftWords;
  const outOfRange = words < min || words > max;
  const flagged = (panel.draft?.warnings ?? []).filter((w) => w.code === "unsupported_number");
  return (
    <>
      <StepHead t={t} title={t("Your email", "إيميلك")} onBack={() => {
          setError(null);
          if (found) go("pick");
          else find();
        }} onClose={close} headRef={headRef} />
      {test && <div className="dev">{t("Test mode: emails go to a test outbox and aren't really sent.", "وضع الاختبار: الإيميل يروح لصندوق تجريبي وما ينرسل فعلياً.")}</div>}
      {panel.draft ? (
        <dl className="mail-meta">
          <dt>{t("To", "إلى")}</dt>
          <dd>
            {panel.draft.toName && <><bdi>{panel.draft.toName}</bdi> · </>}
            <bdi dir="ltr" className="addr"><EmailText email={panel.draft.to} /></bdi>
          </dd>
          <dt>{t("From", "من")}</dt>
          <dd>
            {panel.connection ? (
              <bdi dir="ltr" className="addr"><EmailText email={panel.connection.accountEmail} /></bdi>
            ) : (
              t("Your inbox, connect it before sending", "بريدك، توصّله قبل الإرسال", "بريدك، توصّلينه قبل الإرسال")
            )}
          </dd>
        </dl>
      ) : (
        <div className="skeleton" style={{ height: "3rem" }} aria-hidden="true" />
      )}
      <p className="small muted" style={{ margin: 0 }}>
        {t("In English. Edit anything; we never add facts that aren't in your profile.", "بالإنجليزي. عدّل اللي تبي، وما نضيف معلومة مو في ملفك.", "بالإنجليزي. عدّلي اللي تبين، وما نضيف معلومة مو في ملفك.")}
      </p>
      {flagged.length > 0 && (
        <div className="warnbox">
          <b>{t("These numbers aren't in your profile. Check them before sending:", "هالأرقام مو موجودة في ملفك، راجعها قبل الإرسال:", "هالأرقام مو موجودة في ملفك، راجعيها قبل الإرسال:")}</b>
          <p style={{ margin: ".3rem 0 0" }}>
            {[...new Set(flagged.flatMap((w) => w.items ?? []))].map((n, i) => (
              <span key={n}>{i > 0 && (lang === "ar" ? "، " : ", ")}<bdi dir="ltr">{n}</bdi></span>
            ))}
          </p>
        </div>
      )}
      <div className="letter" lang="en">
        <label className="field">
          <span className="small muted" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} style={{ textAlign: "start" }}>{t("Subject", "الموضوع")}</span>
          <input className="input" name="subject" value={subject} maxLength={150} onChange={(e) => { setSubject(e.target.value); setSavedNote(false); }} />
        </label>
        <label className="field">
          <span className="small muted" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} style={{ textAlign: "start" }}>{t("Message", "الرسالة")}</span>
          <textarea className="input body" name="body" value={body} maxLength={4000} aria-describedby="wc" onChange={(e) => { setBody(e.target.value); setSavedNote(false); }} />
        </label>
        <p id="wc" className="small" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} style={{ margin: 0, textAlign: "start" }}>
          <span className={outOfRange ? "tag warn" : undefined}>
            {t(`${words} words · aim for ${min}–${max}`, `${words} كلمة · الأفضل من ${min} إلى ${max}`)}
          </span>
        </p>
        {panel.draft && (
          <div className="mail-fixed">
            <span className="small" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
              <Icon name="lock" />
              {t("Added to every email. It can't be removed.", "ينضاف لكل إيميل وما ينحذف.")}
            </span>
            <p>{panel.draft.signOff}</p>
            <p>{panel.draft.footer}</p>
          </div>
        )}
        <div className="chips" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} style={{ alignItems: "center" }}>
          <span className="small muted">{t("Attached:", "المرفقات:")}</span>
          <span className="chip"><Icon name="doc" />{t("Resume (Word)", "السيرة (وورد)")}</span>
          <span className="chip"><Icon name="doc" />{t("Letter (Word)", "الخطاب (وورد)")}</span>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sheet-foot">
        <div className="row-btns">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={save}>{t("Save draft", "احفظ المسودة", "احفظي المسودة")}</button>
          <button type="button" className="btn btn-cta" style={{ flex: 1 }} disabled={busy || !panel.draft} onClick={send}>
            <span className="ic">{busy ? <span className="spin" /> : <Icon name="send" />}</span>
            {busy ? t("Sending…", "نرسل…") : t("Send from my inbox", "أرسل من بريدي", "أرسلي من بريدي")}
          </button>
        </div>
        {savedNote && <span className="small muted" role="status">{t("Saved", "انحفظ")}</span>}
        <p className="small muted" style={{ margin: 0 }}>{t("Goes out from your inbox, to this address only.", "ينرسل من بريدك، لهالعنوان بس.")}</p>
      </div>
    </>
  );
}

/** Design E6: the email as it was sent, under the documents on the job page. */
export function SentEmail({ lang, addressForm, panel, test }: { lang: Lang; addressForm: AddressForm; panel: EmailPanel; test: boolean }) {
  const t = translator(lang, addressForm);
  const d = panel.draft;
  if (!d || d.status !== "sent" || !d.sentText) return null;
  const date = d.sentAt ? new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long" }).format(new Date(d.sentAt)) : "";
  return (
    <details className="card">
      <summary style={{ display: "flex", gap: ".4rem", alignItems: "center" }}>
        <Icon name="mail" />
        {t("The email you sent", "الإيميل اللي أرسلته", "الإيميل اللي أرسلتِه")}
        {test && d.sender === "mock" && <span className="tag">{t("Test", "تجريبي")}</span>}
      </summary>
      <dl className="mail-meta" style={{ marginTop: ".6rem" }}>
        <dt>{t("To", "إلى")}</dt>
        <dd><bdi dir="ltr" className="addr"><EmailText email={d.to} /></bdi></dd>
        <dt>{t("Sent", "انرسل")}</dt>
        <dd>{date}</dd>
      </dl>
      <pre className="mail-sent" lang="en" dir="ltr" style={{ marginTop: ".6rem" }}>{`${d.subject}\n\n${d.sentText}`}</pre>
    </details>
  );
}

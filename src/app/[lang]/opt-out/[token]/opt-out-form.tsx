"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { translator, type Lang } from "@/lib/i18n";
import { optOutAction } from "../../outreach-actions";

export function OptOutForm({ lang, token, masked, done: initiallyDone }: { lang: Lang; token: string; masked: string; done: boolean }) {
  const t = translator(lang);
  const [done, setDone] = useState(initiallyDone);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (done && !initiallyDone) head.current?.focus();
  }, [done, initiallyDone]);

  if (done) {
    return (
      <section className="card" style={{ display: "grid", gap: ".7rem" }}>
        <span className="mark" style={{ background: "var(--brand-soft)", color: "var(--ink)" }}><Icon name="check" /></span>
        <h2 tabIndex={-1} ref={head}>{t("Done", "تم الإيقاف")}</h2>
        <p style={{ margin: 0 }}>{t("This address won't get emails from Wadhifa users.", "ما راح توصل هالعنوان إيميلات من مستخدمي تطبيق وظيفة.")}</p>
        <p className="small muted" style={{ margin: 0 }}>
          {t("Emails sent before now stay with their senders; we can't recall them.", "الإيميلات اللي انرسلت قبل كذا تبقى عند أصحابها وما نقدر نسحبها.")}
        </p>
      </section>
    );
  }
  return (
    <section className="card" style={{ display: "grid", gap: ".7rem" }}>
      <span className="mark" style={{ background: "var(--mint)", color: "var(--ink)" }}><Icon name="mail" /></span>
      <h2>{t("You got an email from someone looking for a job", "وصلك إيميل من شخص يبحث عن وظيفة")}</h2>
      <p style={{ margin: 0 }}>{t("They wrote it with help from the Wadhifa app and sent it from their own inbox.", "انكتب بمساعدة تطبيق وظيفة وانرسل من البريد الشخصي للمرسل.")}</p>
      <p className="small muted" style={{ margin: 0 }}>
        {t("Address: ", "العنوان: ")}
        <bdi dir="ltr" className="addr">{masked}</bdi>
      </p>
      <p style={{ margin: 0 }}>{t("Once confirmed, no Wadhifa user can email this address through the app.", "بعد التأكيد، ما يقدر أي مستخدم في تطبيق وظيفة يراسل هالعنوان من خلال التطبيق.")}</p>
      {error && <p className="error" role="alert">{t("Something went wrong. Please try again.", "صار خطأ. الرجاء المحاولة مرة ثانية.")}</p>}
      <form
        action={() =>
          start(async () => {
            setError(false);
            const r = await optOutAction(token);
            if (r.ok) setDone(true);
            else setError(true);
          })
        }
      >
        <button className="btn btn-cta btn-block" disabled={pending}>
          <span className="ic">{pending ? <span className="spin" /> : <Icon name="check" />}</span>
          {t("Confirm and stop", "تأكيد الإيقاف")}
        </button>
      </form>
      <p className="small muted" style={{ margin: 0 }}>{t("We keep only a scrambled code of the address, so the block lasts.", "نحتفظ برمز مشفّر للعنوان بس، عشان يستمر الإيقاف.")}</p>
    </section>
  );
}

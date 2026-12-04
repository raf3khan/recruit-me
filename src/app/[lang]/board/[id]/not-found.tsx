"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { translator } from "@/lib/i18n";

/** Shown for a bad, closed-and-deleted or unknown job id, in the page's language. */
export default function NotFound() {
  const lang = useParams<{ lang: string }>().lang === "en" ? "en" : "ar";
  const t = translator(lang);
  return (
    <>
      <header className="top">
        <Link className="icon-btn" href={`/${lang}/board`} aria-label={t("Back to jobs", "رجوع للوظائف")}>
          <Icon name="back" />
        </Link>
        <h1>{t("Job details", "تفاصيل الوظيفة")}</h1>
        <LangSwitch lang={lang} />
        <Link className="btn-text" href={`/${lang}/signup`}>{t("Sign in", "دخول")}</Link>
      </header>
      <main className="content" id="main">
        <div className="card empty">
          <h2>{t("We couldn't find this job", "ما لقينا هالوظيفة")}</h2>
          <p className="muted">{t("The company may have taken it down.", "يمكن الشركة شالتها من صفحتها.")}</p>
          <Link className="btn btn-ghost" href={`/${lang}/board`}>{t("Browse other jobs", "عرض وظائف ثانية")}</Link>
        </div>
      </main>
    </>
  );
}

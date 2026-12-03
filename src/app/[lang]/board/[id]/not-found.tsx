"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";

/** Shown for a bad, closed-and-deleted or unknown job id, in the page's language. */
export default function NotFound() {
  const lang = useParams<{ lang: string }>().lang === "en" ? "en" : "ar";
  const ar = lang === "ar";
  return (
    <>
      <header className="top">
        <Link className="icon-btn" href={`/${lang}/board`} aria-label={ar ? "رجوع للوظائف" : "Back to jobs"}>
          <Icon name="back" />
        </Link>
        <h1>{ar ? "تفاصيل الوظيفة" : "Job details"}</h1>
        <LangSwitch lang={lang} />
        <Link className="btn-text" href={`/${lang}/signup`}>{ar ? "دخول" : "Sign in"}</Link>
      </header>
      <main className="content" id="main">
        <div className="card empty">
          <h2>{ar ? "ما لقينا هالوظيفة" : "We couldn't find this job"}</h2>
          <p className="muted">{ar ? "يمكن الشركة شالتها من صفحتها." : "The company may have taken it down."}</p>
          <Link className="btn btn-ghost" href={`/${lang}/board`}>{ar ? "عرض وظائف ثانية" : "Browse other jobs"}</Link>
        </div>
      </main>
    </>
  );
}

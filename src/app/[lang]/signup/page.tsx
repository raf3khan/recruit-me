import Link from "next/link";
import { Suspense } from "react";
import { IntentBanner } from "@/components/board-bits";
import { Logo } from "@/components/page";
import { intentJob } from "@/lib/feed/intent";
import type { Lang } from "@/lib/i18n";
import { LangSwitch } from "@/components/lang-switch";
import { LegalLinks } from "@/components/legal";
import { isLang } from "@/lib/i18n";
import { SignupForm } from "./signup-form";

/** Sign-up and sign-in are the same: a phone number and a code. Copy here is gender-neutral. */
export default async function Signup({ params }: PageProps<"/[lang]/signup">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ar";
  return (
    <div className="auth">
      <div className="auth-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link href={`/${lang}/board`} aria-label={lang === "ar" ? "وظيفة، لوحة الوظائف" : "Wadhifa, job board"}>
            <Logo lang={lang} />
          </Link>
          <LangSwitch lang={lang} />
        </div>
        <Suspense fallback={null}>
          <Intent lang={lang} />
        </Suspense>
        <SignupForm lang={lang} />
        <Suspense fallback={null}>
          <BrowseFirst lang={lang} />
        </Suspense>
        <LegalLinks lang={lang} />
      </div>
    </div>
  );
}

/** The job they pressed Apply on, if any; otherwise a way to look at jobs first. */
async function Intent({ lang }: { lang: Lang }) {
  const job = await intentJob();
  if (job) return <IntentBanner lang={lang} job={job} />;
  return null;
}

async function BrowseFirst({ lang }: { lang: Lang }) {
  if (await intentJob()) return null;
  return (
    <Link className="btn-text small" href={`/${lang}/board`} style={{ justifySelf: "center", textAlign: "center" }}>
      {lang === "ar" ? "عرض الوظائف قبل التسجيل" : "Browse jobs first"}
    </Link>
  );
}

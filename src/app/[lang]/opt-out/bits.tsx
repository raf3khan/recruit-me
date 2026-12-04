import Link from "next/link";
import { LegalLinks } from "@/components/legal";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/page";
import { translator, type Lang } from "@/lib/i18n";

/** Public and gender-neutral. "تطبيق وظيفة" so the name doesn't read as the word for "job". */
export function OptOutShell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const t = translator(lang);
  return (
    <>
      <header className="top">
        <Link href={`/${lang}`} aria-label={t("Home", "الرئيسية")}>
          <Logo lang={lang} name={false} />
        </Link>
        <h1>{t("Stop candidate emails", "إيقاف إيميلات المتقدّمين")}</h1>
        <LangSwitch lang={lang} />
      </header>
      <main className="content" id="main">
        {children}
        <LegalLinks lang={lang} />
      </main>
    </>
  );
}

export function OptOutInfo({ lang, kind }: { lang: Lang; kind: "bad" | "none" }) {
  const t = translator(lang);
  return (
    <section className="card" style={{ display: "grid", gap: ".7rem" }}>
      <h2>{kind === "bad" ? t("This link doesn't work", "هالرابط ما يشتغل") : t("Stop candidate emails", "إيقاف إيميلات المتقدّمين")}</h2>
      <p style={{ margin: 0 }}>
        {kind === "bad"
          ? t(
              "The link may be incomplete. Copy the full link from the email, or contact us through the privacy page.",
              "ممكن يكون الرابط ناقص. الأفضل نسخ الرابط كامل من الإيميل، أو التواصل معنا عن طريق صفحة الخصوصية.",
            )
          : t(
              "Every email sent through Wadhifa has its own stop link. Please open the link from the email itself.",
              "كل إيميل ينرسل عن طريق تطبيق وظيفة فيه رابط إيقاف خاص فيه. الأفضل فتح الرابط من الإيميل نفسه.",
            )}
      </p>
      <Link className="btn-text" href={`/${lang}/privacy`} style={{ justifySelf: "start", minHeight: "2.75rem", display: "inline-flex", alignItems: "center" }}>
        {t("Privacy page", "صفحة الخصوصية")}
      </Link>
    </section>
  );
}

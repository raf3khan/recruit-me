"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function SwitchLink({ lang, path }: { lang: "ar" | "en"; path: string }) {
  const other = lang === "ar" ? "en" : "ar";
  return (
    <Link className="lang-btn" href={path.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`)} hrefLang={other} lang={other}>
      {other === "en" ? "English" : "عربي"}
    </Link>
  );
}

function Live({ lang }: { lang: "ar" | "en" }) {
  const path = usePathname() ?? `/${lang}`;
  const query = useSearchParams()?.toString();
  // Keep the query so switching language doesn't drop the job board filters.
  return <SwitchLink lang={lang} path={query ? `${path}?${query}` : path} />;
}

/** Links to the same page (and query) in the other language. */
export function LangSwitch({ lang }: { lang: "ar" | "en" }) {
  return (
    <Suspense fallback={<SwitchLink lang={lang} path={`/${lang}`} />}>
      <Live lang={lang} />
    </Suspense>
  );
}

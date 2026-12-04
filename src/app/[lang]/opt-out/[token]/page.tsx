import { connection } from "next/server";
import { Suspense } from "react";
import { Loading } from "@/components/page";
import { getDb } from "@/lib/db";
import { isLang, type Lang } from "@/lib/i18n";
import { optOutInfo } from "@/lib/outreach/service";
import { OptOutInfo, OptOutShell } from "../bits";
import { OptOutForm } from "./opt-out-form";

async function Body({ params }: { params: Promise<{ lang: string; token: string }> }) {
  await connection();
  const { lang: raw, token } = await params;
  const lang: Lang = isLang(raw) ? raw : "ar";
  const info = await optOutInfo(await getDb(), token);
  return (
    <OptOutShell lang={lang}>
      {info ? <OptOutForm lang={lang} token={token} masked={info.masked} done={info.done} /> : <OptOutInfo lang={lang} kind="bad" />}
    </OptOutShell>
  );
}

/** Reached only from the link in an email. A GET never opts anyone out; only the button does. */
export default function OptOutPage({ params }: PageProps<"/[lang]/opt-out/[token]">) {
  return (
    <Suspense fallback={<main className="content"><Loading /></main>}>
      <Body params={params} />
    </Suspense>
  );
}

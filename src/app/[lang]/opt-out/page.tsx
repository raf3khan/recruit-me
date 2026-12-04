import { isLang } from "@/lib/i18n";
import { OptOutInfo, OptOutShell } from "./bits";

export default async function OptOutIndex({ params }: PageProps<"/[lang]/opt-out">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ar";
  return (
    <OptOutShell lang={lang}>
      <OptOutInfo lang={lang} kind="none" />
    </OptOutShell>
  );
}

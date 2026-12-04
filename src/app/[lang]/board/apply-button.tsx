"use client";

import { useActionState } from "react";
import { Icon } from "@/components/icon";
import { translator, type Lang } from "@/lib/i18n";
import { applyFeedJobAction, type FormState } from "../actions";

/** Apply posts (never a link), so prefetching can't add the job. */
export function ApplyButton({ lang, feedJobId, label }: { lang: Lang; feedJobId: string; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(applyFeedJobAction, null);
  return (
    <form action={action} style={{ display: "grid", gap: ".4rem", flex: 1 }}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="feedJobId" value={feedJobId} />
      {state?.error && <p className="error" role="alert" style={{ margin: 0, textAlign: "center" }}>{state.error}</p>}
      <button className="btn btn-cta btn-block" disabled={pending}>
        <span className="ic">{pending ? <span className="spin" aria-hidden="true" /> : <Icon name="arrow" />}</span>
        {pending ? translator(lang)("One moment…", "لحظات…") : label}
      </button>
    </form>
  );
}

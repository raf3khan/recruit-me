import type { LlmProvider } from "@/lib/llm/provider";
import { OUTREACH_RULES } from "@/lib/plan-limits";
import { numbersIn, profileCorpus, type Warning } from "@/lib/tailoring/assemble";
import { OUTREACH_EMAIL_SYSTEM, outreachEmailPrompt } from "@/lib/tailoring/prompts";
import { OutreachDraftSchema, type CandidateProfile, type JobAnalysis, type JobPosting } from "@/lib/tailoring/schemas";

export async function writeOutreachEmail(
  llm: LlmProvider,
  profile: CandidateProfile,
  analysis: JobAnalysis,
  job: JobPosting,
  recipient: { name: string | null; role: string | null },
): Promise<{ subject: string; body: string }> {
  const draft = await llm.generate({
    task: "write_outreach_email",
    system: OUTREACH_EMAIL_SYSTEM,
    prompt: outreachEmailPrompt(profile, analysis, job, recipient),
    schema: OutreachDraftSchema,
    input: { profile, analysis, job, recipient },
    effort: "low",
  });
  return { subject: cleanSubject(draft.subject), body: [draft.greeting, ...draft.paragraphs].join("\n\n") };
}

/** One line, no control characters (no header injection), at most 150 characters. */
export function cleanSubject(subject: string): string {
  return subject.replace(/[\r\n\t\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);
}

export const wordCount = (text: string) => (text.trim().match(/\S+/g) ?? []).length;

/** Words in the paragraphs, without the greeting line. */
export function bodyWords(body: string): number {
  const parts = body.trim().split(/\n\s*\n/);
  const rest = parts.length > 1 && /^(dear|hi|hello)\b/i.test(parts[0]) ? parts.slice(1) : parts;
  return wordCount(rest.join(" "));
}

/** Flags numbers the profile doesn't have and a length outside the range. Never edits the text. */
/** `jobText` is the job title and company: a number there (a programme year) is not a claim. */
export function checkOutreach(profile: CandidateProfile, body: string, jobText = "", subject = ""): Warning[] {
  const warnings: Warning[] = [];
  const known = new Set([...numbersIn(profileCorpus(profile)), ...numbersIn(jobText)]);
  const bad = [...new Set(numbersIn(`${subject}\n${body}`).filter((n) => !known.has(n)))];
  if (bad.length > 0) {
    warnings.push({ code: "unsupported_number", message: `The email mentions numbers not in your profile (${bad.join(", ")}). Check it before sending.`, items: bad });
  }
  const words = bodyWords(body);
  const [min, max] = OUTREACH_RULES.draftWords;
  if (words < min || words > max) warnings.push({ code: "length", message: `The email is ${words} words; ${min}-${max} reads best.` });
  return warnings;
}

/**
 * The text that is sent: the candidate's body, then the sign-off and a fixed opt-out line the
 * candidate cannot remove. Plain text only. The footer wording is a draft for the lawyer.
 */
export function composeEmail(body: string, candidateName: string, sourceUrl: string, optOutUrl: string): string {
  return [body.trim(), signOff(candidateName), outreachFooter(sourceUrl, optOutUrl)].join("\n\n");
}

export const signOff = (candidateName: string) => `Kind regards,\n${candidateName}`;

/** The fixed footer under every email. Wording is a placeholder until the lawyer settles it. */
export function outreachFooter(sourceUrl: string, optOutUrl: string): string {
  const where = /^https?:\/\//.test(sourceUrl) ? sourceUrl : "a public job post";
  return `--\nI found your address published at ${where}. This is a one-off email about one job. To not receive emails from Wadhifa users again: ${optOutUrl}`;
}

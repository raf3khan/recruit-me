import type { ResumeDocument } from "../tailoring/assemble";

/**
 * The Harvard-format CV as a list of blocks, top to bottom. The Word file, the
 * plain text and the in-app preview all render these, so they always match.
 *
 * One column, standard headings, Education first (fresh graduates), no headline
 * and no summary. Dates and places sit at the end of the line (a right tab stop
 * in Word, which ATS parsers read as plain text).
 */
export interface Span {
  text: string;
  bold?: boolean;
  italics?: boolean;
}

export type Block =
  | { kind: "name"; text: string }
  | { kind: "contact"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "line"; left: Span[]; right: Span | null }
  | { kind: "bullet"; text: string }
  | { kind: "labelled"; label: string; text: string };

export const HARVARD_SECTIONS = ["Education", "Experience", "Projects", "Leadership & Activities", "Skills & Interests"] as const;

export function dateRange(start: string | null, end: string | null): string | null {
  if (start && end) return `${start} – ${end}`;
  return start ?? end ?? null;
}

const line = (left: Span[], right: string | null, italics = false): Block => ({ kind: "line", left, right: right ? { text: right, italics } : null });

export function harvardBlocks(doc: ResumeDocument): Block[] {
  const out: Block[] = [{ kind: "name", text: doc.fullName }];
  const contact = [doc.contact.location, doc.contact.phone, doc.contact.email, doc.contact.linkedin, doc.contact.portfolio].filter(Boolean).join(" · ");
  if (contact) out.push({ kind: "contact", text: contact });

  if (doc.education.length > 0) {
    out.push({ kind: "heading", text: "Education" });
    for (const e of doc.education) {
      out.push(line([{ text: e.institution, bold: true }], e.location));
      const degree = [[e.degree, e.field].filter(Boolean).join(", "), e.gpa ? `GPA ${e.gpa}` : null].filter(Boolean).join("; ");
      out.push(line([{ text: degree }], dateRange(e.startDate, e.endDate)));
      e.highlights.slice(0, 3).forEach((h) => out.push({ kind: "bullet", text: h }));
    }
  }

  if (doc.experience.length > 0) {
    out.push({ kind: "heading", text: "Experience" });
    for (const x of doc.experience) {
      out.push(line([{ text: x.organization, bold: true }], x.location));
      out.push(line([{ text: x.role, italics: true }], dateRange(x.startDate, x.endDate)));
      x.bullets.forEach((b) => out.push({ kind: "bullet", text: b }));
    }
  }

  if (doc.projects.length > 0) {
    out.push({ kind: "heading", text: "Projects" });
    for (const p of doc.projects) {
      out.push(line([{ text: p.name, bold: true }], p.context, true));
      p.bullets.forEach((b) => out.push({ kind: "bullet", text: b }));
      if (p.technologies.length > 0) out.push({ kind: "bullet", text: `Tools: ${p.technologies.join(", ")}` });
    }
  }

  const activities = doc.activities ?? [];
  if (activities.length > 0) {
    out.push({ kind: "heading", text: "Leadership & Activities" });
    activities.forEach((a) => out.push({ kind: "bullet", text: a }));
  }

  const certs = doc.certifications.map((c) => [c.name, c.issuer, c.date].filter(Boolean).join(", "));
  if (doc.skills.length > 0 || doc.languages.length > 0 || certs.length > 0) {
    out.push({ kind: "heading", text: "Skills & Interests" });
    if (doc.skills.length > 0) out.push({ kind: "labelled", label: "Technical:", text: doc.skills.join(", ") });
    if (doc.languages.length > 0) out.push({ kind: "labelled", label: "Languages:", text: doc.languages.map((l) => `${l.name} (${l.level})`).join(", ") });
    if (certs.length > 0) out.push({ kind: "labelled", label: "Certifications:", text: certs.join("; ") });
  }
  return out;
}

/** Plain text, for copy-paste into portal forms. */
export function harvardText(doc: ResumeDocument): string {
  const lines: string[] = [];
  for (const b of harvardBlocks(doc)) {
    if (b.kind === "name" || b.kind === "contact") lines.push(b.text);
    else if (b.kind === "heading") lines.push("", b.text.toUpperCase());
    else if (b.kind === "line") lines.push(b.left.map((s) => s.text).join("") + (b.right ? ` | ${b.right.text}` : ""));
    else if (b.kind === "bullet") lines.push(`• ${b.text}`);
    else lines.push(`${b.label} ${b.text}`);
  }
  return lines.join("\n");
}

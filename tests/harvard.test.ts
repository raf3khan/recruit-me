import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { resumeToDocx, resumeToText, coverLetterToDocx } from "@/lib/render/docx";
import { harvardBlocks, HARVARD_SECTIONS } from "@/lib/render/harvard";
import { assembleResume, assignIds } from "@/lib/tailoring/assemble";
import { SAMPLE_PROFILE } from "@/lib/tailoring/sample";
import type { TailoredResume } from "@/lib/tailoring/schemas";

/** Reads one file out of a .docx (a zip) without a zip library. */
function readZipEntry(zip: Buffer, name: string): string {
  let offset = 0;
  while (offset < zip.length - 4) {
    if (zip.readUInt32LE(offset) !== 0x04034b50) break;
    const method = zip.readUInt16LE(offset + 8);
    const compressed = zip.readUInt32LE(offset + 18);
    const nameLen = zip.readUInt16LE(offset + 26);
    const extraLen = zip.readUInt16LE(offset + 28);
    const entryName = zip.subarray(offset + 30, offset + 30 + nameLen).toString();
    const start = offset + 30 + nameLen + extraLen;
    const data = zip.subarray(start, start + compressed);
    if (entryName === name) return (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    offset = start + compressed;
  }
  throw new Error(`${name} not found`);
}

function sampleDoc() {
  const profile = assignIds(SAMPLE_PROFILE);
  const tailored: TailoredResume = {
    education: profile.education.map((e) => ({ id: e.id, bullets: e.highlights })),
    experience: profile.experience.map((e) => ({ id: e.id, bullets: e.bullets })),
    projects: profile.projects.map((p) => ({ id: p.id, bullets: p.bullets })),
    certificationIds: profile.certifications.map((c) => c.id),
    skills: profile.skills,
    coverage: [],
    gaps: [],
    adviceAr: [],
  };
  // A pack made before Dec 2026 still carries a headline and summary; the CV must leave them out.
  const doc = { ...assembleResume(profile, tailored).document, headline: "Data Analyst | SQL | Power BI", summary: "A model-written summary that Harvard format leaves out." };
  return { profile, doc };
}

describe("Harvard-format CV", () => {
  it("opens with the name and contact, then Education; no headline or summary", () => {
    const { doc } = sampleDoc();
    const blocks = harvardBlocks(doc);
    expect(blocks[0]).toEqual({ kind: "name", text: doc.fullName });
    expect(blocks[1].kind).toBe("contact");
    expect(blocks[2]).toEqual({ kind: "heading", text: "Education" });
    const text = resumeToText(doc);
    expect(text).not.toContain(doc.summary!);
    expect(text).not.toContain(doc.headline!);
  });

  it("keeps the Harvard section order", () => {
    const { doc } = sampleDoc();
    const headings = harvardBlocks(doc).filter((b) => b.kind === "heading").map((b) => (b as { text: string }).text);
    const expected = HARVARD_SECTIONS.filter((s) => headings.includes(s));
    expect(headings).toEqual(expected);
    expect(headings[0]).toBe("Education");
  });

  it("copies Leadership & Activities word for word from the profile", () => {
    const { doc, profile } = sampleDoc();
    expect(profile.activities.length).toBeGreaterThan(0);
    expect(doc.activities).toEqual(profile.activities);
    const text = resumeToText(doc);
    for (const a of profile.activities) expect(text).toContain(`• ${a}`);
  });

  it("skips Leadership & Activities on older packs that have none", () => {
    const { doc } = sampleDoc();
    const old = { ...doc, activities: undefined };
    expect(resumeToText(old)).not.toContain("LEADERSHIP");
  });

  it("the .docx is A4, Times New Roman, with no tables, drawings or text boxes", async () => {
    const { doc } = sampleDoc();
    for (const file of [await resumeToDocx(doc), await coverLetterToDocx({ greeting: "Dear Hiring Team,", paragraphs: ["Hello."], closing: "Kind regards," }, doc.fullName)]) {
      const xml = readZipEntry(file, "word/document.xml");
      expect(xml).not.toMatch(/<w:tbl[ >]/);
      expect(xml).not.toContain("<w:drawing");
      expect(xml).not.toContain("<w:txbxContent");
      expect(xml).toMatch(/<w:pgSz[^>]*w:w="11906"[^>]*w:h="16838"/);
      expect(xml).toContain("Times New Roman");
      expect(xml).not.toContain("Calibri");
    }
  });
});

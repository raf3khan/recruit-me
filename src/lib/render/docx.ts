import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import type { ResumeDocument } from "../tailoring/assemble";
import { harvardBlocks, harvardText, type Block } from "./harvard";
import type { CoverLetter } from "../tailoring/schemas";

/**
 * ATS-friendly Word files in Harvard format: one column, real text (no tables,
 * images or text boxes), standard section names, Times New Roman, A4.
 * The one-typeface rule is for the app's UI; this is an English document.
 */

const FONT = "Times New Roman";
const BODY_SIZE = 22; // half-points: 11pt
const NAME_SIZE = 32; // 16pt
// A4 in twips, with 0.75 inch margins.
const PAGE = { width: 11906, height: 16838 };
const PAGE_MARGIN = 1080;
const RIGHT_TAB = PAGE.width - 2 * PAGE_MARGIN;

function run(text: string, opts: { bold?: boolean; italics?: boolean; size?: number } = {}): TextRun {
  return new TextRun({ text, font: FONT, size: opts.size ?? BODY_SIZE, bold: opts.bold, italics: opts.italics });
}

function toParagraph(block: Block): Paragraph {
  switch (block.kind) {
    case "name":
      return new Paragraph({ alignment: AlignmentType.CENTER, children: [run(block.text, { bold: true, size: NAME_SIZE })] });
    case "contact":
      return new Paragraph({ alignment: AlignmentType.CENTER, children: [run(block.text)], spacing: { after: 120 } });
    case "heading":
      return new Paragraph({
        children: [run(block.text.toUpperCase(), { bold: true })],
        spacing: { before: 200, after: 60 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 1 } },
      });
    case "line": {
      const left = block.left.map((s) => run(s.text, { bold: s.bold, italics: s.italics }));
      return new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
        children: block.right ? [...left, run(`\t${block.right.text}`, { italics: block.right.italics })] : left,
        spacing: { before: 40 },
      });
    }
    case "bullet":
      return new Paragraph({ children: [run(block.text)], bullet: { level: 0 }, spacing: { after: 20 } });
    case "labelled":
      return new Paragraph({ children: [run(`${block.label} `, { bold: true }), run(block.text)] });
  }
}

export function resumeParagraphs(doc: ResumeDocument): Paragraph[] {
  return harvardBlocks(doc).map(toParagraph);
}

function wrap(children: Paragraph[], title: string, author: string): Document {
  return new Document({
    creator: author,
    title,
    styles: { default: { document: { run: { font: FONT, size: BODY_SIZE } } } },
    sections: [
      {
        properties: {
          page: { size: PAGE, margin: { top: PAGE_MARGIN, bottom: PAGE_MARGIN, left: PAGE_MARGIN, right: PAGE_MARGIN } },
        },
        children,
      },
    ],
  });
}

export async function resumeToDocx(doc: ResumeDocument): Promise<Buffer> {
  return Packer.toBuffer(wrap(resumeParagraphs(doc), `${doc.fullName} - Resume`, doc.fullName));
}

export async function coverLetterToDocx(letter: CoverLetter, fullName: string): Promise<Buffer> {
  const children = [
    new Paragraph({ children: [run(letter.greeting)], spacing: { after: 200 } }),
    ...letter.paragraphs.map((p) => new Paragraph({ children: [run(p)], spacing: { after: 200 } })),
    new Paragraph({ children: [run(letter.closing)] }),
    new Paragraph({ children: [run(fullName)] }),
  ];
  return Packer.toBuffer(wrap(children, `${fullName} - Cover Letter`, fullName));
}

/** Plain text versions, for copy-paste into portal forms. */
export function resumeToText(doc: ResumeDocument): string {
  return harvardText(doc);
}

export function coverLetterToText(letter: CoverLetter, fullName: string): string {
  return [letter.greeting, "", ...letter.paragraphs.flatMap((p) => [p, ""]), letter.closing, fullName].join("\n");
}

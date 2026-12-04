import { harvardBlocks, type Block, type Span } from "@/lib/render/harvard";
import type { ResumeDocument } from "@/lib/tailoring/assemble";

function SpanText({ span }: { span: Span }) {
  if (span.bold) return <b>{span.text}</b>;
  if (span.italics) return <i>{span.text}</i>;
  return <span>{span.text}</span>;
}

/**
 * The Harvard-format CV as the candidate will send it. Built from the same blocks
 * as the Word file, so the order and content always match.
 */
export function ResumePreview({ doc }: { doc: ResumeDocument }) {
  const blocks = harvardBlocks(doc);
  const out: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) out.push(<ul key={`ul-${out.length}`}>{bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>);
    bullets = [];
  };
  blocks.forEach((b: Block, i) => {
    if (b.kind === "bullet") {
      bullets.push(b.text);
      return;
    }
    flush();
    if (b.kind === "name") out.push(<h4 key={i}>{b.text}</h4>);
    else if (b.kind === "contact") out.push(<p key={i} className="c">{b.text}</p>);
    else if (b.kind === "heading") out.push(<h5 key={i}>{b.text}</h5>);
    else if (b.kind === "line")
      out.push(
        <div key={i} className="row">
          <span>{b.left.map((s, j) => <SpanText key={j} span={s} />)}</span>
          {b.right && <SpanText span={b.right} />}
        </div>,
      );
    else
      out.push(
        <p key={i}>
          <b>{b.label}</b> {b.text}
        </p>,
      );
  });
  flush();
  return (
    <div className="doc" lang="en" dir="ltr">
      {out}
    </div>
  );
}

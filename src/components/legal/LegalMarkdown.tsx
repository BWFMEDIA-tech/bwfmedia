import { parseInline, type LegalBlock } from "@/lib/legal";

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, i) =>
        part.kind === "bold" ? (
          <strong key={i} className="font-semibold text-foreground">{part.text}</strong>
        ) : part.kind === "flag" ? (
          <mark key={i} className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[0.85em] font-medium text-primary">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

export function LegalMarkdown({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-foreground/75">
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          const Tag = block.level === 2 ? "h2" : "h3";
          return (
            <Tag key={i} id={block.id} className={block.level === 2
              ? "scroll-mt-28 pt-6 text-xl font-semibold tracking-tight text-foreground"
              : "scroll-mt-28 pt-2 text-base font-semibold text-foreground"}>
              {block.text}
            </Tag>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-primary/70">
              {block.items.map((item, j) => <li key={j}><Inline text={item} /></li>)}
            </ul>
          );
        }
        return <p key={i}><Inline text={block.text} /></p>;
      })}
    </div>
  );
}

// Shared, browser-safe helpers for the Legal Center.

export const LEGAL_CATEGORIES = [
  { id: "general", label: "General Legal" },
  { id: "artist", label: "Artist & Creator Agreements" },
  { id: "monetization", label: "Streaming & Monetization" },
  { id: "arena", label: "Live Arena & Community" },
  { id: "copyright", label: "Copyright & Third-Party Services" },
] as const;

export type LegalCategoryId = (typeof LEGAL_CATEGORIES)[number]["id"];

export const CONSENT_METHODS = ["button", "checkbox", "signup", "checkout", "onboarding"] as const;
export type ConsentMethod = (typeof CONSENT_METHODS)[number];

export type LegalDocSummary = {
  slug: string;
  title: string;
  category: LegalCategoryId;
  summary: string;
  external_path: string | null;
  requires_acceptance: boolean;
  published_version: number | null;
  updated_at: string;
};

export type LegalBlock =
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

export function headingId(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
}

/** Parses the small text format legal documents are stored in: "## " and "### " headings, "- " lists and paragraphs. */
export function parseLegalBody(body: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  const used = new Map<string, number>();
  let paragraph: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    if (list.length) blocks.push({ type: "list", items: list });
    paragraph = [];
    list = [];
  };
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      const text = heading[2]!.trim();
      const base = headingId(text);
      const seen = used.get(base) ?? 0;
      used.set(base, seen + 1);
      blocks.push({ type: "heading", level: heading[1]!.length === 2 ? 2 : 3, text, id: seen ? `${base}-${seen + 1}` : base });
    } else if (/^[-*]\s+/.test(line)) {
      if (paragraph.length) flush();
      list.push(line.replace(/^[-*]\s+/, ""));
    } else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

const FLAG = /\[(ATTORNEY REVIEW|ADMIN PLACEHOLDER|OWNER DECISION REQUIRED)[^\]]*\]/g;

/** Open items an administrator must settle before a document can be relied on. */
export function findLegalFlags(body: string): string[] {
  return body.match(FLAG) ?? [];
}

export type InlinePart = { kind: "text" | "bold" | "flag"; text: string };

export function parseInline(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  const pattern = /\*\*(.+?)\*\*|\[(?:ATTORNEY REVIEW|ADMIN PLACEHOLDER|OWNER DECISION REQUIRED)[^\]]*\]/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push({ kind: "text", text: text.slice(last, match.index) });
    parts.push(match[1] ? { kind: "bold", text: match[1] } : { kind: "flag", text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

export function formatLegalDate(value: string | null | undefined): string {
  if (!value) return "Not set";
  const d = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  return Number.isNaN(d.getTime()) ? "Not set" : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

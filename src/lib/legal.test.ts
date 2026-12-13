import { describe, expect, it } from "vitest";
import { findLegalFlags, parseInline, parseLegalBody } from "./legal";

describe("legal document text", () => {
  it("splits headings, lists and paragraphs", () => {
    const blocks = parseLegalBody("Intro line\ncontinues.\n\n## 1. Scope\n- one\n- two\n\n### Detail\nText");
    expect(blocks).toEqual([
      { type: "paragraph", text: "Intro line continues." },
      { type: "heading", level: 2, text: "1. Scope", id: "1-scope" },
      { type: "list", items: ["one", "two"] },
      { type: "heading", level: 3, text: "Detail", id: "detail" },
      { type: "paragraph", text: "Text" },
    ]);
  });

  it("gives repeated headings distinct anchors", () => {
    const ids = parseLegalBody("## Contact\n\n## Contact").map((b) => (b.type === "heading" ? b.id : ""));
    expect(ids).toEqual(["contact", "contact-2"]);
  });

  it("finds every open review flag", () => {
    const body = "Pay [OWNER DECISION REQUIRED: share] then [ATTORNEY REVIEW: cap] at [ADMIN PLACEHOLDER: address] [see note]";
    expect(findLegalFlags(body)).toHaveLength(3);
    expect(parseInline("a **b** [ATTORNEY REVIEW: x]").map((p) => p.kind)).toEqual(["text", "bold", "text", "flag"]);
  });
});

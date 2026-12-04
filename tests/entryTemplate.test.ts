import { describe, expect, it } from "vitest";
import { renderEntryTemplate } from "../src/journal/entryTemplate";

describe("renderEntryTemplate", () => {
  const created = new Date(2026, 11, 3, 8, 23, 1);

  it("replaces date, time and title tokens globally and case-insensitively", () => {
    expect(renderEntryTemplate(
      "{{date}} {{TIME}} {{title}} / {{ title }}",
      created,
      "2026-12-03-08-23-01",
    )).toEqual({
      frontmatter: "",
      separator: "",
      body: "2026-12-03 08:23 2026-12-03-08-23-01 / 2026-12-03-08-23-01",
    });
  });

  it("supports date arithmetic, custom Moment formats, yesterday and tomorrow", () => {
    expect(renderEntryTemplate(
      "{{date+1d}} {{time-2h}} {{date:dddd, MMMM D}} {{yesterday}} {{tomorrow}}",
      created,
      "entry",
    ).body).toBe("2026-12-04 2026-12-03 Thursday, December 3 2026-12-02 2026-12-04");
  });

  it("keeps template frontmatter and its separator out of the editor body", () => {
    expect(renderEntryTemplate(
      "---\ntags:\n  - {{title}}\n---\n\nTemplate body for {{date}}",
      created,
      "2026-12-03-08-23-01",
    )).toEqual({
      frontmatter: "---\ntags:\n  - 2026-12-03-08-23-01\n---\n",
      separator: "\n",
      body: "Template body for 2026-12-03",
    });
  });
});
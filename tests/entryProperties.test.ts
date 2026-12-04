import { describe, expect, it } from "vitest";
import { collectEntryPropertyChoices, entryHasPropertyValue } from "../src/journal/entryProperties";
import type { JournalEntry } from "../src/journal/entry";

function entry(path: string): JournalEntry {
  return { file: { path } as JournalEntry["file"], created: new Date(0), tags: [] };
}

describe("entryProperties", () => {
  it("collects distinct scalar values and excludes tags and selected properties", () => {
    const first = entry("first.md");
    const second = entry("second.md");
    const frontmatter = new Map([
      [first.file.path, { type: "Thought", status: true, tags: ["journal"], created: "today" }],
      [second.file.path, { type: "Secret", status: false, tags: ["private"], created: "yesterday" }],
    ]);

    expect(collectEntryPropertyChoices([first, second], (item) => frontmatter.get(item.file.path), ["created"]))
      .toEqual([
        { property: "status", value: "false" },
        { property: "status", value: "true" },
        { property: "type", value: "Secret" },
        { property: "type", value: "Thought" },
      ]);
  });

  it("matches scalar and list values exactly", () => {
    expect(entryHasPropertyValue({ type: "Thought" }, "type", "Thought")).toBe(true);
    expect(entryHasPropertyValue({ type: ["Thought", "Private"] }, "type", "Private")).toBe(true);
    expect(entryHasPropertyValue({ type: "Thought" }, "type", "though")).toBe(false);
    expect(entryHasPropertyValue({ type: { nested: "Thought" } }, "type", "Thought")).toBe(false);
  });
});
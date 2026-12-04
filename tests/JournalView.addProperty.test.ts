// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addEntry, createHarness, internals, settle, timelineEl } from "./journalViewHarness";
import type { Harness } from "./journalViewHarness";
import { Notice } from "./obsidian-mock";
import type { TFile } from "obsidian";

/** The property menu writes only configured properties from the journal header. */
describe("JournalView add property", () => {
  let harness: Harness;

  beforeEach(() => {
    vi.useFakeTimers();
    Notice.instances = [];
    harness = createHarness();
  });

  afterEach(async () => {
    await harness.view.onClose();
    harness.service.unload();
    vi.useRealTimers();
  });

  function row(path: string): HTMLElement {
    const found = Array.from(timelineEl(harness.view).querySelectorAll<HTMLElement>(".journal-entry"))
      .find((candidate) => candidate.dataset.path === path);
    if (!found) throw new Error(`no row for ${path}`);
    return found;
  }

  async function openWith(): Promise<TFile> {
    const file = addEntry(harness, new Date(2026, 7, 12, 22, 41, 52), "Body text");
    harness.service.load();
    await harness.view.onOpen();
    return file;
  }

  function propertyMenu(path: string): HTMLSelectElement {
    row(path).querySelector<HTMLButtonElement>(".journal-entry-property-add")!.click();
    const select = row(path).querySelector<HTMLSelectElement>(".journal-entry-property-select");
    if (!select) throw new Error("property selector did not open");
    return select;
  }

  function choose(select: HTMLSelectElement, value: string): void {
    select.value = value;
    select.dispatchEvent(new Event("change"));
  }

  it("sits after + tag and before the entry menu", async () => {
    const file = await openWith();
    const header = row(file.path).querySelector(".journal-entry-header")!;
    const propertyAdder = header.querySelector(".journal-entry-property-adder")!;

    expect(propertyAdder.previousElementSibling?.classList.contains("journal-entry-tag-adder")).toBe(true);
    expect(propertyAdder.nextElementSibling?.classList.contains("journal-entry-actions")).toBe(true);
    expect(propertyAdder.querySelector(".journal-entry-property-add")?.textContent).toBe("+ property");
  });

  it("selects a predefined value and adds the configured property", async () => {
    harness.plugin.settings.entryProperties = [{ name: "type", values: ["Thought", "Secret", "Private"] }];
    const file = await openWith();
    harness.app.metadataCache.frontmatter.set(file.path, {
      created: "2026-08-12T22:41:52-05:00",
    });
    const property = propertyMenu(file.path);
    choose(property, "0");
    const value = row(file.path).querySelector<HTMLSelectElement>(".journal-entry-property-select");
    if (!value) throw new Error("value selector did not open");
    choose(value, "Secret");
    await settle();

    expect(harness.app.vault.contents.get(file.path)).toContain("\ntype: \"Secret\"\n---\n");
  });

  it("manually changes an existing scalar property", async () => {
    harness.plugin.settings.entryProperties = [{ name: "type", values: [] }];
    const file = addEntry(harness, new Date(2026, 7, 12, 22, 41, 52), "Body text");
    harness.app.vault.contents.set(file.path, `---\ntype: Thought\n---\nBody text`);
    harness.app.metadataCache.frontmatter.set(file.path, { type: "Thought" });
    harness.service.load();
    await harness.view.onOpen();

    const property = propertyMenu(file.path);
    choose(property, "0");
    const input = row(file.path).querySelector<HTMLInputElement>(".journal-entry-property-input");
    if (!input) throw new Error("manual value field did not open");
    expect(input.value).toBe("Thought");
    input.value = "Private";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();

    expect(harness.app.vault.contents.get(file.path)).toBe(`---\ntype: "Private"\n---\nBody text`);
  });

  it("closes on Escape without writing", async () => {
    harness.plugin.settings.entryProperties = [{ name: "type", values: ["Thought", "Secret"] }];
    const file = await openWith();
    const property = propertyMenu(file.path);
    const before = harness.app.vault.contents.get(file.path);
    property.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();

    expect(harness.app.vault.contents.get(file.path)).toBe(before);
    expect(row(file.path).querySelector(".journal-entry-property-editor")).toBeNull();
  });

  it("refuses an unsafe frontmatter mismatch visibly and leaves the note untouched", async () => {
    harness.plugin.settings.entryProperties = [{ name: "type", values: ["Thought", "Secret"] }];
    const file = addEntry(harness, new Date(2026, 7, 12, 22, 41, 52), "Body text");
    const data = `---\ntype: Thought\n---\nBody text`;
    harness.app.vault.contents.set(file.path, data);
    harness.app.metadataCache.frontmatter.set(file.path, { created: "2026-08-12" });
    harness.service.load();
    await harness.view.onOpen();
    vi.spyOn(console, "error").mockImplementation(() => {});

    const property = propertyMenu(file.path);
    choose(property, "0");
    const value = row(file.path).querySelector<HTMLSelectElement>(".journal-entry-property-select")!;
    choose(value, "Secret");
    await settle();

    expect(harness.app.vault.contents.get(file.path)).toBe(data);
    expect(Notice.instances.map((notice) => notice.message).join(" ")).toContain("edited safely here");
  });

  it("shows a notice when no properties have been configured", async () => {
    const file = await openWith();
    row(file.path).querySelector<HTMLButtonElement>(".journal-entry-property-add")!.click();
    expect(Notice.instances.map((notice) => notice.message)).toContain("Configure entry properties in settings first.");
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addEntry, createHarness, internals, timelineEl } from "./journalViewHarness";
import type { Harness } from "./journalViewHarness";

function renderedPaths(harness: Harness): string[] {
  return Array.from(timelineEl(harness.view).querySelectorAll<HTMLElement>(".journal-entry"))
    .map((el) => el.dataset.path ?? "");
}

function scopeBar(harness: Harness): HTMLElement {
  return internals(harness.view).scopeBarEl as HTMLElement;
}

describe("JournalView property scope", () => {
  let harness: Harness;

  beforeEach(() => {
    vi.useFakeTimers();
    harness = createHarness();
  });

  afterEach(async () => {
    await harness.view.onClose();
    harness.service.unload();
    vi.useRealTimers();
  });

  async function openWithProperties() {
    const thought = addEntry(harness, new Date(2026, 7, 12, 22, 0, 0));
    const secret = addEntry(harness, new Date(2026, 7, 12, 18, 0, 0));
    const olderThought = addEntry(harness, new Date(2026, 7, 11, 9, 0, 0));
    harness.app.metadataCache.frontmatter.set(thought.path, { created: "2026-08-12T22:00:00", type: "Thought" });
    harness.app.metadataCache.frontmatter.set(secret.path, { created: "2026-08-12T18:00:00", type: "Secret" });
    harness.app.metadataCache.frontmatter.set(olderThought.path, { created: "2026-08-11T09:00:00", type: "Thought" });
    harness.service.load();
    await harness.view.onOpen();
    return { thought, secret, olderThought };
  }

  it("shows only entries with the selected property value and can clear the filter", async () => {
    const { thought, secret, olderThought } = await openWithProperties();

    await harness.view.setPropertyScope("type", "Thought");

    expect(renderedPaths(harness)).toEqual([thought.path, olderThought.path]);
    expect(scopeBar(harness).querySelector(".journal-scope-property")?.textContent).toBe("type: Thought");
    expect(renderedPaths(harness)).not.toContain(secret.path);

    scopeBar(harness).querySelector<HTMLButtonElement>(".journal-scope-clear")?.click();
    await vi.waitFor(() => expect(renderedPaths(harness)).toEqual([thought.path, secret.path, olderThought.path]));
  });

  it("shows an explanatory empty state when no property value matches", async () => {
    await openWithProperties();
    await harness.view.setPropertyScope("type", "Private");

    expect(renderedPaths(harness)).toEqual([]);
    expect(timelineEl(harness.view).querySelector(".journal-empty")?.textContent)
      .toBe("No entries with type: Private.");
  });

  it("updates membership when a property changes outside the timeline", async () => {
    const { thought, secret } = await openWithProperties();
    await harness.view.setPropertyScope("type", "Thought");
    expect(renderedPaths(harness)).toContain(thought.path);
    expect(renderedPaths(harness)).not.toContain(secret.path);

    harness.app.metadataCache.frontmatter.set(secret.path, { created: "2026-08-12T18:00:00", type: "Thought" });
    harness.app.metadataCache.trigger("changed", secret);
    vi.advanceTimersByTime(300);
    await vi.waitFor(() => expect(renderedPaths(harness)).toContain(secret.path));
  });

  it("composes with a date anchor", async () => {
    const { thought, secret, olderThought } = await openWithProperties();
    await harness.view.setPropertyScope("type", "Thought");
    await harness.view.goToDate(new Date(2026, 7, 11, 23, 59, 59));

    expect(renderedPaths(harness)).toEqual([olderThought.path]);
    expect(renderedPaths(harness)).not.toContain(thought.path);
    expect(renderedPaths(harness)).not.toContain(secret.path);
  });
});

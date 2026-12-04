// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Menu as ObsidianMenu } from "obsidian";
import { createHarness } from "./journalViewHarness";
import { Menu } from "./obsidian-mock";

describe("JournalView pane menu", () => {
  it("adds both filter actions to More options and routes to their existing flows", async () => {
    const harness = createHarness();
    const filterByTag = vi.fn(async () => {});
    const filterByProperty = vi.fn(async () => {});
    Object.assign(harness.plugin, { filterByTag, filterByProperty });
    const menu = new Menu();

    harness.view.onPaneMenu(menu as unknown as ObsidianMenu, "more-options");

    expect(menu.items.map((item) => item.title)).toEqual(["Filter by tag", "Filter by property"]);
    menu.findItem("Filter by tag")?.click();
    menu.findItem("Filter by property")?.click();
    expect(filterByTag).toHaveBeenCalledOnce();
    expect(filterByProperty).toHaveBeenCalledOnce();
  });

  it("does not add filter actions to the tab-header menu", async () => {
    const harness = createHarness();
    const menu = new Menu();

    harness.view.onPaneMenu(menu as unknown as ObsidianMenu, "tab-header");

    expect(menu.items).toHaveLength(0);
  });
});

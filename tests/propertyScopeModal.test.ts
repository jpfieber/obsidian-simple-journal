// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { PropertyScopeModal, type PropertyScopeChoice } from "../src/views/PropertyScopeModal";
import { installDomHelpers } from "./obsidian-mock";

installDomHelpers(globalThis as unknown as Window & typeof globalThis);

function modal(hasScope: boolean) {
  const choices = [
    { property: "type", value: "Thought" },
    { property: "type", value: "Secret" },
    { property: "status", value: "Private" },
  ];
  const chosen: PropertyScopeChoice[] = [];
  const instance = new PropertyScopeModal({} as App, choices, hasScope, (choice) => chosen.push(choice));
  return { instance, chosen };
}

describe("PropertyScopeModal", () => {
  it("lists property/value pairs and filters either part case-insensitively", () => {
    const { instance } = modal(false);
    expect(instance.getSuggestions("")).toEqual([
      { property: "type", value: "Thought" },
      { property: "type", value: "Secret" },
      { property: "status", value: "Private" },
    ]);
    expect(instance.getSuggestions("type sec" )).toEqual([{ property: "type", value: "Secret" }]);
  });

  it("keeps Clear filter reachable while a scope is active", () => {
    const { instance } = modal(true);
    expect(instance.getSuggestions("nomatch")).toEqual([{ kind: "clear" }]);
  });

  it("renders and returns a chosen property/value pair", () => {
    const { instance, chosen } = modal(false);
    const choice = { property: "type", value: "Secret" };
    const el = document.createElement("div");
    instance.renderSuggestion(choice, el);
    instance.onChooseSuggestion(choice, new MouseEvent("click"));
    expect(el.textContent).toBe("type: Secret");
    expect(chosen).toEqual([choice]);
  });
});
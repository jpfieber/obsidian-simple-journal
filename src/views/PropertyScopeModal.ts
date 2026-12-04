import { type App, SuggestModal } from "obsidian";
import type { EntryPropertyChoice } from "../journal/entryProperties";

export type PropertyScopeChoice = EntryPropertyChoice | { kind: "clear" };

export class PropertyScopeModal extends SuggestModal<PropertyScopeChoice> {
  constructor(
    app: App,
    private readonly choices: readonly EntryPropertyChoice[],
    private readonly hasScope: boolean,
    private readonly onChoose: (choice: PropertyScopeChoice) => void,
  ) {
    super(app);
    this.setPlaceholder("Filter journal by property or value");
    this.emptyStateText = "No matching properties.";
  }

  getSuggestions(query: string): PropertyScopeChoice[] {
    const needle = query.trim().toLowerCase();
    const matches = this.choices.filter(({ property, value }) =>
      `${property} ${value}`.toLowerCase().includes(needle),
    );
    return this.hasScope ? [{ kind: "clear" }, ...matches] : matches;
  }

  renderSuggestion(choice: PropertyScopeChoice, el: HTMLElement): void {
    el.setText("kind" in choice ? "Clear filter" : `${choice.property}: ${choice.value}`);
  }

  onChooseSuggestion(choice: PropertyScopeChoice, _evt: MouseEvent | KeyboardEvent): void {
    this.onChoose(choice);
  }
}
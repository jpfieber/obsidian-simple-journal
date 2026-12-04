import { Notice, setTooltip } from "obsidian";
import type { EntryPropertyDefinition } from "../settings/settings";

export interface EntryPropertyAdderDeps {
  definitions(): readonly EntryPropertyDefinition[];
  currentValue(name: string): string;
  commit(name: string, value: string): Promise<void>;
}

export function createEntryPropertyAdder(containerEl: HTMLElement, deps: EntryPropertyAdderDeps): void {
  const button = containerEl.createEl("button", {
    cls: "journal-entry-property-add",
    text: "+ property",
    attr: { type: "button" },
  });
  setTooltip(button, "Add or change property");

  let editorEl: HTMLElement | null = null;
  let committing = false;

  const closeEditor = (): void => {
    editorEl?.remove();
    editorEl = null;
    button.hidden = false;
  };

  const commit = async (definition: EntryPropertyDefinition, raw: string): Promise<void> => {
    const value = raw.trim();
    if (!value) {
      closeEditor();
      button.focus();
      return;
    }
    if (committing) return;

    committing = true;
    closeEditor();
    button.focus();
    try {
      await deps.commit(definition.name, value);
    } finally {
      committing = false;
    }
  };

  const openValueEditor = (definition: EntryPropertyDefinition): void => {
    editorEl?.remove();
    const editor = containerEl.createDiv({ cls: "journal-entry-property-editor" });
    editorEl = editor;

    if (definition.values.length > 0) {
      const select = editor.createEl("select", {
        cls: "journal-entry-property-select",
        attr: { "aria-label": `Choose ${definition.name}` },
      });
      select.createEl("option", { value: "", text: `Choose ${definition.name}` });
      for (const value of definition.values) {
        select.createEl("option", { value, text: value });
      }
      const current = deps.currentValue(definition.name);
      if (definition.values.includes(current)) select.value = current;
      select.addEventListener("change", () => {
        if (select.value) void commit(definition, select.value);
      });
      select.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          closeEditor();
          button.focus();
        }
      });
      select.focus();
      return;
    }

    const input = editor.createEl("input", {
      cls: "journal-entry-property-input",
      attr: {
        type: "text",
        placeholder: `Set ${definition.name}`,
        "aria-label": `Set ${definition.name}`,
        enterkeyhint: "done",
        autocomplete: "off",
        spellcheck: "false",
      },
    });
    input.value = deps.currentValue(definition.name);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        void commit(definition, input.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeEditor();
        button.focus();
      }
    });
    input.focus();
  };

  button.addEventListener("click", () => {
    if (editorEl) return;
    const definitions = deps.definitions();
    if (definitions.length === 0) {
      new Notice("Configure entry properties in settings first.");
      return;
    }

    button.hidden = true;
    const editor = containerEl.createDiv({ cls: "journal-entry-property-editor" });
    editorEl = editor;
    const select = editor.createEl("select", {
      cls: "journal-entry-property-select",
      attr: { "aria-label": "Choose property" },
    });
    select.createEl("option", { value: "", text: "Choose property" });
    definitions.forEach((definition, index) => {
      select.createEl("option", { value: String(index), text: definition.name });
    });
    select.addEventListener("change", () => {
      const definition = definitions[Number(select.value)];
      if (definition) openValueEditor(definition);
    });
    select.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeEditor();
        button.focus();
      }
    });
    select.focus();
  });
}
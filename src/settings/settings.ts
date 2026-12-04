import {
  DEFAULT_ENTRY_FOLDER_LAYOUT,
  DEFAULT_CUSTOM_FOLDER_FORMAT,
  ENTRY_FOLDER_LAYOUTS,
  sanitizeCustomFolderFormat,
  type EntryFolderLayout,
} from "../journal/folderLayout";
import { DEFAULT_DATE_PROPERTY } from "../journal/markdownDoc";
import {
  DEFAULT_ENTRY_FILENAME_FORMAT,
  ENTRY_FILENAME_FORMATS,
  DEFAULT_CUSTOM_FILENAME_FORMAT,
  sanitizeCustomFilenameFormat,
  type EntryFilenameFormat,
} from "../utils/dates";

export interface JournalSettings {
  /** Vault-relative folder that holds journal entries. */
  journalFolder: string;
  /** Vault-relative Markdown template path; blank uses the built-in entry shell. */
  templateFileLocation: string;
  entryProperties: EntryPropertyDefinition[];
  /**
   * How new entries are foldered inside `journalFolder`: by year and month,
  * by year, not at all, or with a custom Moment format. See CLAUDE.md § Storage Model.
   *
   * Governs where a new entry is WRITTEN, and where a corrected timestamp
   * puts an entry the plugin already manages. It moves nothing on its own —
   * bringing an existing journal over to one shape is the
   * `Reorganize journal folders` command, which previews and confirms first.
   */
  entryFolders: EntryFolderLayout;
  customFolderFormat: string;
  previousCustomFolderFormats: string[];
  /**
   * How a new entry's file is named: `2026-08-12-17-23-41` or
   * `20260812_172341`. See CLAUDE.md § Filename formats.
   *
   * Names new files, and a file whose timestamp is corrected. Reading
   * recognises every shape whatever this says, so changing it orphans nothing
   * and renames nothing on its own.
   */
  entryFilenames: EntryFilenameFormat;
  customFilenameFormat: string;
  previousCustomFilenameFormats: string[];
  /**
   * The frontmatter property holding an entry's date and time — `created`
   * unless the user's other tooling already uses that name for something
   * else. See CLAUDE.md § The date property.
   *
   * Read, written into new entries, and rewritten by a time correction. One
   * property and no fallback chain: a `created` beside a configured
   * `created_time` is ignored.
   */
  dateProperty: string;
  /**
   * Show a mentions panel at the bottom of notes that journal entries link
   * to. Off by default: this is the surface that relies on Obsidian's
   * internal layout DOM (see `mentionsFooter.ts`), and nobody should end up
   * with UI appearing under their notes without having asked for it.
   */
  showMentionsUnderNotes: boolean;
  /**
   * Keep a journal mentions panel in the sidebar. Governs AUTOMATIC PLACEMENT
   * only — exactly as the calendar's placement policy does. The view type is
   * always registered (a saved layout referring to an unregistered type is a
   * broken layout), and `Open journal mentions` works regardless, because a
   * command is how you reach a thing.
   */
  mentionsSidebar: boolean;
  /**
   * Whether the footer's panel is collapsed to its header. Remembered UI
   * state, not a setting: it deliberately does NOT appear in the settings tab
   * — the only way to change it is the header the state is about.
   *
   * One boolean for the whole vault rather than one per note, so a user who
   * has folded the panel away does not have to fold it again under every note
   * they open.
   *
   * Expanded by default, because the justification for this whole surface is
   * seeing entry content instead of a list of filenames; starting collapsed
   * would quietly turn it back into the list.
   */
  mentionsFooterCollapsed: boolean;
}

export interface EntryPropertyDefinition {
  name: string;
  values: string[];
}

export const DEFAULT_SETTINGS: JournalSettings = {
  journalFolder: "Journal",
  templateFileLocation: "",
  entryProperties: [],
  entryFolders: DEFAULT_ENTRY_FOLDER_LAYOUT,
  customFolderFormat: DEFAULT_CUSTOM_FOLDER_FORMAT,
  previousCustomFolderFormats: [],
  entryFilenames: DEFAULT_ENTRY_FILENAME_FORMAT,
  customFilenameFormat: DEFAULT_CUSTOM_FILENAME_FORMAT,
  previousCustomFilenameFormats: [],
  dateProperty: DEFAULT_DATE_PROPERTY,
  showMentionsUnderNotes: false,
  mentionsSidebar: false,
  mentionsFooterCollapsed: false,
};

function isLayout(value: unknown): value is EntryFolderLayout {
  return ENTRY_FOLDER_LAYOUTS.includes(value as EntryFolderLayout);
}

function isFilenameFormat(value: unknown): value is EntryFilenameFormat {
  return ENTRY_FILENAME_FORMATS.includes(value as EntryFilenameFormat);
}

// Letters (any script), digits, `_` and `-`, not starting with `-`: a plain
// YAML key that never needs quoting, which is what lets `setCreatedProperty`
// match and write its line literally. See CLAUDE.md § The date property.
const PROPERTY_NAME = /^[\p{L}\p{N}_][\p{L}\p{N}_-]*$/u;
const INVALID_TEMPLATE_PATH_CHARS = /[\\:*?"<>|\p{Cc}]/u;

/** A vault-relative template path, blank when no template is configured. */
export function sanitizeTemplateFileLocation(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  const path = value.trim();
  if (path === "") return "";
  if (path.startsWith("/") || INVALID_TEMPLATE_PATH_CHARS.test(path)) return null;
  if (path.split("/").some((part) => part === "" || part === "." || part === ".." || /[. ]$/.test(part))) {
    return null;
  }
  return path;
}

/**
 * The trimmed property name, or null when it cannot be used as one. Exported
 * so the settings field can refuse a value the same way loading does.
 */
export function sanitizeDateProperty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return PROPERTY_NAME.test(trimmed) ? trimmed : null;
}

/** Validates the configured property menu, dropping invalid/reserved entries. */
export function sanitizeEntryProperties(
  value: unknown,
  dateProperty = DEFAULT_DATE_PROPERTY,
): EntryPropertyDefinition[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const reserved = new Set(["tag", "tags", dateProperty.toLowerCase()]);
  const definitions: EntryPropertyDefinition[] = [];

  for (const candidate of value.slice(0, 50)) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const raw = candidate as { name?: unknown; values?: unknown };
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (!PROPERTY_NAME.test(name) || reserved.has(name.toLowerCase()) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const values = Array.isArray(raw.values)
      ? [...new Set(raw.values
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item.length <= 500 && !/[\r\n,\p{Cc}]/u.test(item)))]
        .slice(0, 100)
      : [];
    definitions.push({ name, values });
  }

  return definitions;
}

export function parseEntryPropertiesText(
  value: unknown,
  dateProperty = DEFAULT_DATE_PROPERTY,
): EntryPropertyDefinition[] | null {
  if (typeof value !== "string" || value.length > 10_000) return null;
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const definitions: EntryPropertyDefinition[] = [];

  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon < 1) return null;
    const name = line.slice(0, colon).trim();
    const valuesText = line.slice(colon + 1).trim();
    const values = valuesText ? valuesText.split(",").map((item) => item.trim()) : [];
    if (values.some((item) => item === "")) return null;
    definitions.push({ name, values });
  }

  const sanitized = sanitizeEntryProperties(definitions, dateProperty);
  if (sanitized.length !== definitions.length) return null;
  return sanitized.every((definition, index) => definition.values.length === definitions[index].values.length)
    ? sanitized
    : null;
}

export function formatEntryPropertiesText(definitions: readonly EntryPropertyDefinition[]): string {
  return definitions.map(({ name, values }) => `${name}:${values.length ? ` ${values.join(", ")}` : ""}`).join("\n");
}

/**
 * Turns whatever is in `data.json` into settings the rest of the plugin may
 * trust.
 *
 * `stored` is `unknown` on purpose: `Plugin.loadData` returns whatever JSON is
 * on disk, which a user or an older build may have written, so nothing about
 * its shape is guaranteed. Every field is checked here and nowhere else, which
 * is why a hand-edited `data.json` cannot poison a folder path, flip a panel
 * into a non-boolean state, or hand `entryFolderPath` a layout it has no case
 * for.
 *
 * Pure, and separate from the loading, so it can be tested without a real
 * Obsidian `Plugin` behind it.
 */
export function sanitizeSettings(stored: unknown): JournalSettings {
  // No cast needed: every property of `Partial<JournalSettings>` is optional,
  // so the narrowed `object` satisfies it. The checks below are what actually
  // decide what is usable.
  const raw: Partial<JournalSettings> =
    typeof stored === "object" && stored !== null ? stored : {};

  const settings: JournalSettings = { ...DEFAULT_SETTINGS, ...raw };

  if (typeof settings.journalFolder !== "string" || settings.journalFolder.trim() === "") {
    settings.journalFolder = DEFAULT_SETTINGS.journalFolder;
  }
  settings.templateFileLocation = sanitizeTemplateFileLocation(settings.templateFileLocation) ??
    DEFAULT_SETTINGS.templateFileLocation;

  if (!isLayout(settings.entryFolders)) {
    settings.entryFolders = DEFAULT_SETTINGS.entryFolders;
  }

  settings.customFolderFormat = sanitizeCustomFolderFormat(settings.customFolderFormat) ??
    DEFAULT_SETTINGS.customFolderFormat;
  settings.previousCustomFolderFormats = Array.isArray(raw.previousCustomFolderFormats)
    ? [...new Set(raw.previousCustomFolderFormats.map(sanitizeCustomFolderFormat)
      .filter((format): format is string => format !== null))]
    : [];

  if (!isFilenameFormat(settings.entryFilenames)) {
    settings.entryFilenames = DEFAULT_SETTINGS.entryFilenames;
  }
  settings.customFilenameFormat = sanitizeCustomFilenameFormat(settings.customFilenameFormat) ??
    DEFAULT_SETTINGS.customFilenameFormat;
  settings.previousCustomFilenameFormats = Array.isArray(raw.previousCustomFilenameFormats)
    ? [...new Set(raw.previousCustomFilenameFormats.map(sanitizeCustomFilenameFormat)
      .filter((format): format is string => format !== null))]
    : [];

  settings.dateProperty = sanitizeDateProperty(settings.dateProperty) ?? DEFAULT_SETTINGS.dateProperty;
  settings.entryProperties = sanitizeEntryProperties(settings.entryProperties, settings.dateProperty);

  if (typeof settings.showMentionsUnderNotes !== "boolean") {
    settings.showMentionsUnderNotes = DEFAULT_SETTINGS.showMentionsUnderNotes;
  }
  if (typeof settings.mentionsSidebar !== "boolean") {
    settings.mentionsSidebar = DEFAULT_SETTINGS.mentionsSidebar;
  }
  // Remembered UI state rather than a configured setting, but it is written to
  // the same `data.json` and read by the same code, so it gets the same check.
  if (typeof settings.mentionsFooterCollapsed !== "boolean") {
    settings.mentionsFooterCollapsed = DEFAULT_SETTINGS.mentionsFooterCollapsed;
  }

  return settings;
}

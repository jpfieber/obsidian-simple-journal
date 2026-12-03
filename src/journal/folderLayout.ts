/**
 * Where an entry's file lives, in one place.
 *
 * No vault access. Every writer in the plugin computes its target
 * folder through `entryFolderPath` with the CURRENT setting: `createEntry` for
 * a new entry, `renameEntryToMatch` after a corrected timestamp, and
 * `reorganizeEntries` for the bulk move. Three callers, one function, so they
 * cannot disagree about where an entry belongs — the same structural guarantee
 * `EntryRepository.withFreeName` gives those same three about collision
 * suffixes.
 *
 * Custom folders use Obsidian's public Moment formatter and are validated
 * before being joined to the journal root.
 */

import { moment } from "obsidian";

/** The folder layouts offered in settings. */
export type EntryFolderLayout = "year-month" | "year" | "flat" | "custom";

export const DEFAULT_CUSTOM_FOLDER_FORMAT = "YYYY/YYYY-MM/YYYY-MM-DD_ddd";

function isSafeFolderPath(path: string): boolean {
  return !/[\\:*?"<>|\p{Cc}]/u.test(path) &&
    path.split("/").every((part) => part !== "" && part !== "." && part !== ".." && !/[. ]$/.test(part));
}

export function sanitizeCustomFolderFormat(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "" || value.length > 200) return null;
  const format = value.trim();
  if (format.includes("\\")) return null;
  for (const date of [new Date(2026, 0, 5, 9, 7, 3), new Date(2026, 11, 31, 23, 59, 59)]) {
    const path = moment(date).format(format);
    if (!isSafeFolderPath(path)) return null;
  }
  return format;
}

/**
 * What every existing journal already uses, so an upgrade changes nothing and
 * a settings file with no value (or a corrupt one) lands here.
 */
export const DEFAULT_ENTRY_FOLDER_LAYOUT: EntryFolderLayout = "year-month";

/** Every layout, in the order the settings dropdown offers them. */
export const ENTRY_FOLDER_LAYOUTS: readonly EntryFolderLayout[] = [
  "year-month",
  "year",
  "flat",
  "custom",
];

/** Strips leading and trailing slashes so settings like "/Journal/" behave. */
function normalizeRoot(root: string): string {
  return root.replace(/^\/+|\/+$/g, "");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Joins path segments, dropping the empty ones a vault-root journal produces. */
function join(...segments: string[]): string {
  return segments.filter((segment) => segment !== "").join("/");
}

/**
 * The folder `date`'s entry belongs in under `layout`.
 *
 * Returns "" — not "/" and not "." — for a flat layout on a journal folder
 * that is itself the vault root. A caller building a file path from this must
 * join rather than interpolate, or it produces a leading slash; see
 * `EntryRepository.withFreeName`.
 */
export function entryFolderPath(
  root: string,
  date: Date,
  layout: EntryFolderLayout,
  customFormat = DEFAULT_CUSTOM_FOLDER_FORMAT,
): string {
  const base = normalizeRoot(root);

  switch (layout) {
    case "custom": {
      const format = sanitizeCustomFolderFormat(customFormat);
      if (format === null) throw new Error("Invalid custom entry folder format");
      const path = moment(date).format(format);
      if (!isSafeFolderPath(path)) {
        throw new Error("Custom entry folder format produced an invalid path");
      }
      return join(base, path);
    }
    case "flat":
      return base;
    case "year":
      return join(base, String(date.getFullYear()));
    case "year-month":
      return join(base, String(date.getFullYear()), pad(date.getMonth() + 1));
  }
}

/**
 * Whether `folder` matches a preset or a known custom format, and so is a
 * folder it may move a file OUT of.
 *
 * Replaces the older `isYearMonthFolder`, and answers a deliberately narrow
 * question: not "is this file ours" — the filename convention answers that,
 * and `YYYY-MM-DD-HH-mm-ss[-N].md` is nobody's hand-typed choice — but "did
 * the user file this somewhere on purpose?". `Journal/inbox/` is filing
 * something somewhere. The journal folder's own root is not, which is why the
 * flat shape counts as managed even though a user could have dropped a file
 * there: the consequence is bounded (a time correction relocates that one
 * file, with links following) and the alternative would make the flat layout
 * a place the plugin writes to but will not maintain.
 *
 * Shape only, with no year range: a folder a user named `2026` reads as the
 * year shape. Bounded and benign — the only effect is that a correction
 * crossing a year boundary moves the file to `2027`, which is what a folder
 * named by year would have wanted anyway.
 */
export function isManagedFolder(
  root: string,
  folder: string,
  customFormats: readonly string[] = [],
): boolean {
  const base = normalizeRoot(root);
  const path = normalizeRoot(folder);

  if (path === base) return true;

  // Not `startsWith(base)`: that would accept `Journal2/2026` for a `Journal`
  // journal. The separator has to be there, unless the root is the vault root
  // and there is no separator to require.
  if (base !== "" && !path.startsWith(`${base}/`)) return false;

  const rest = (base === "" ? path : path.slice(base.length + 1)).split("/");

  if (rest.length === 1 && /^\d{4}$/.test(rest[0])) return true;
  if (rest.length === 2 && /^\d{4}$/.test(rest[0]) && /^\d{2}$/.test(rest[1])) return true;
  const relative = rest.join("/");
  return customFormats.some((format) => {
    const date = moment(relative, format, true);
    return date.isValid() && date.format(format) === relative;
  });
}

import type { JournalEntry } from "./entry";

export interface EntryPropertyChoice {
  property: string;
  value: string;
}

function scalarValues(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => {
    if (typeof item === "string") return item === "" ? [] : [item];
    if (typeof item === "number" || typeof item === "boolean") return [String(item)];
    return [];
  });
}

export function entryHasPropertyValue(
  rawFrontmatter: unknown,
  property: string,
  value: string,
): boolean {
  const frontmatter = typeof rawFrontmatter === "object" && rawFrontmatter !== null
    ? rawFrontmatter as Record<string, unknown>
    : undefined;
  if (!frontmatter || !(property in frontmatter)) return false;
  return scalarValues(frontmatter[property]).includes(value);
}

export function collectEntryPropertyChoices(
  entries: readonly JournalEntry[],
  readFrontmatter: (entry: JournalEntry) => unknown,
  excludedProperties: readonly string[] = [],
): EntryPropertyChoice[] {
  const excluded = new Set(["tag", "tags", ...excludedProperties].map((property) => property.toLowerCase()));
  const choices = new Map<string, EntryPropertyChoice>();

  for (const entry of entries) {
    const rawFrontmatter = readFrontmatter(entry);
    const frontmatter = typeof rawFrontmatter === "object" && rawFrontmatter !== null
      ? rawFrontmatter as Record<string, unknown>
      : undefined;
    if (!frontmatter) continue;
    for (const [property, rawValue] of Object.entries(frontmatter)) {
      if (excluded.has(property.toLowerCase())) continue;
      for (const value of scalarValues(rawValue)) {
        const key = `${property}\0${value}`;
        if (!choices.has(key)) choices.set(key, { property, value });
      }
    }
  }

  return [...choices.values()].sort((a, b) => {
    if (a.property !== b.property) return a.property < b.property ? -1 : 1;
    return a.value < b.value ? -1 : a.value > b.value ? 1 : 0;
  });
}
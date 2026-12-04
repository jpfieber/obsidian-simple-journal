/**
 * `data.json` is a file the user can hand-edit and an older build may have
 * written, so nothing about its shape is guaranteed. `sanitizeSettings` is the
 * one place that decides what is usable, and it is pure — which is what makes
 * it testable at all: the loading around it needs a real Obsidian `Plugin`.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  formatEntryPropertiesText,
  parseEntryPropertiesText,
  sanitizeSettings,
} from "../src/settings/settings";

describe("sanitizeSettings", () => {
  it("parses and formats one property per line", () => {
    const parsed = parseEntryPropertiesText("type: Thought, Secret, Private\nmood:");
    expect(parsed).toEqual([
      { name: "type", values: ["Thought", "Secret", "Private"] },
      { name: "mood", values: [] },
    ]);
    expect(formatEntryPropertiesText(parsed ?? [])).toBe("type: Thought, Secret, Private\nmood:");
  });

  it("rejects malformed, duplicate, reserved, and ambiguous value definitions", () => {
    for (const invalid of [
      "type Thought, Secret",
      "type: Thought,",
      "type: Thought\nTYPE: Secret",
      "tags: private",
      "created: date-only",
    ]) {
      expect(parseEntryPropertiesText(invalid)).toBeNull();
    }
  });

  it("accepts custom layouts and validates current and previously used formats", () => {
    const settings = sanitizeSettings({
      entryFolders: "custom",
      customFolderFormat: " YYYY/MM/DD ",
      previousCustomFolderFormats: ["YYYY/MM", "../YYYY", 7, "YYYY/MM"],
    });
    expect(settings.entryFolders).toBe("custom");
    expect(settings.customFolderFormat).toBe("YYYY/MM/DD");
    expect(settings.previousCustomFolderFormats).toEqual(["YYYY/MM"]);
    expect(sanitizeSettings({ customFolderFormat: "../YYYY" }).customFolderFormat)
      .toBe(DEFAULT_SETTINGS.customFolderFormat);
  });

  it("accepts and validates current and previous custom filename formats", () => {
    const settings = sanitizeSettings({
      entryFilenames: "custom",
      customFilenameFormat: " YYYYMMDD_HHmmss ",
      previousCustomFilenameFormats: ["YYYY-MM-DD-HH-mm-ss", "YYYY/MM/DD", 7],
    });
    expect(settings.entryFilenames).toBe("custom");
    expect(settings.customFilenameFormat).toBe("YYYYMMDD_HHmmss");
    expect(settings.previousCustomFilenameFormats).toEqual(["YYYY-MM-DD-HH-mm-ss"]);
    expect(sanitizeSettings({ customFilenameFormat: "YYYY/MM/DD" }).customFilenameFormat)
      .toBe(DEFAULT_SETTINGS.customFilenameFormat);
  });

  it("keeps valid entry property definitions and excludes duplicates and reserved keys", () => {
    expect(sanitizeSettings({
      dateProperty: "created_time",
      entryProperties: [
        { name: "type", values: ["Thought", "Secret", "Private"] },
        { name: "TYPE", values: ["duplicate"] },
        { name: "tags", values: ["work"] },
        { name: "created_time", values: ["2026"] },
        { name: "mood", values: [] },
        { name: "two words", values: ["invalid"] },
      ],
    }).entryProperties).toEqual([
      { name: "type", values: ["Thought", "Secret", "Private"] },
      { name: "mood", values: [] },
    ]);
  });

  it("returns the defaults for a file that is not an object", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("Journal")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(42)).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps values that are usable", () => {
    expect(
      sanitizeSettings({
        journalFolder: "Diary/Entries",
        showMentionsUnderNotes: true,
        mentionsSidebar: true,
        mentionsFooterCollapsed: true,
        entryFolders: "flat",
        entryFilenames: "compact",
        customFilenameFormat: "YYYYMMDD_HHmmss",
        previousCustomFilenameFormats: [],
        dateProperty: "created_time",
      }),
    ).toEqual({
      journalFolder: "Diary/Entries",
      templateFileLocation: "",
      entryProperties: [],
      showMentionsUnderNotes: true,
      mentionsSidebar: true,
      mentionsFooterCollapsed: true,
      entryFolders: "flat",
      customFolderFormat: DEFAULT_SETTINGS.customFolderFormat,
      previousCustomFolderFormats: [],
      entryFilenames: "compact",
      customFilenameFormat: "YYYYMMDD_HHmmss",
      previousCustomFilenameFormats: [],
      dateProperty: "created_time",
    });
  });

  it("falls back to Journal for a folder that is missing, blank, or not a string", () => {
    expect(sanitizeSettings({ journalFolder: "   " }).journalFolder).toBe("Journal");
    expect(sanitizeSettings({ journalFolder: 7 }).journalFolder).toBe("Journal");
    expect(sanitizeSettings({}).journalFolder).toBe("Journal");
  });

  it("accepts a vault-relative template path and rejects unsafe paths", () => {
    expect(sanitizeSettings({ templateFileLocation: " _Meta/Templates/Journal " }).templateFileLocation)
      .toBe("_Meta/Templates/Journal");
    expect(sanitizeSettings({ templateFileLocation: "/Templates/Journal" }).templateFileLocation).toBe("");
    expect(sanitizeSettings({ templateFileLocation: "Templates/../Journal" }).templateFileLocation).toBe("");
    expect(sanitizeSettings({ templateFileLocation: "Templates/Journal\\evil" }).templateFileLocation).toBe("");
  });

  it("falls back for a flag that is not a boolean", () => {
    expect(sanitizeSettings({ showMentionsUnderNotes: "yes" }).showMentionsUnderNotes).toBe(false);
    expect(sanitizeSettings({ mentionsSidebar: 1 }).mentionsSidebar).toBe(false);
    expect(sanitizeSettings({ mentionsFooterCollapsed: null }).mentionsFooterCollapsed).toBe(false);
  });

  it("accepts each folder layout by name", () => {
    expect(sanitizeSettings({ entryFolders: "year-month" }).entryFolders).toBe("year-month");
    expect(sanitizeSettings({ entryFolders: "year" }).entryFolders).toBe("year");
    expect(sanitizeSettings({ entryFolders: "flat" }).entryFolders).toBe("flat");
  });

  /**
   * The one that matters most: an unrecognised layout must not reach
   * `entryFolderPath`, which would then have no case to match and return
   * undefined for a path. It falls back to the layout every existing journal
   * already uses.
   */
  it("falls back to year and month for a layout it does not recognise", () => {
    expect(sanitizeSettings({ entryFolders: "day" }).entryFolders).toBe("year-month");
    expect(sanitizeSettings({ entryFolders: "" }).entryFolders).toBe("year-month");
    expect(sanitizeSettings({ entryFolders: true }).entryFolders).toBe("year-month");
    expect(sanitizeSettings({}).entryFolders).toBe("year-month");
  });

  it("accepts each filename format by name, and falls back to dashed otherwise", () => {
    expect(sanitizeSettings({ entryFilenames: "dashed" }).entryFilenames).toBe("dashed");
    expect(sanitizeSettings({ entryFilenames: "compact" }).entryFilenames).toBe("compact");
    expect(sanitizeSettings({ entryFilenames: "custom" }).entryFilenames).toBe("custom");
    expect(sanitizeSettings({ entryFilenames: "YYYYMMDD" }).entryFilenames).toBe("dashed");
    expect(sanitizeSettings({ entryFilenames: 1 }).entryFilenames).toBe("dashed");
    expect(sanitizeSettings({}).entryFilenames).toBe("dashed");
  });

  it("accepts a plain property name, including non-ASCII letters, and trims it", () => {
    expect(sanitizeSettings({ dateProperty: "created_time" }).dateProperty).toBe("created_time");
    expect(sanitizeSettings({ dateProperty: "date-created" }).dateProperty).toBe("date-created");
    expect(sanitizeSettings({ dateProperty: "oluşturulma" }).dateProperty).toBe("oluşturulma");
    expect(sanitizeSettings({ dateProperty: "  created_time " }).dateProperty).toBe("created_time");
  });

  /**
   * The name is spliced into a line match and into the YAML the plugin
   * writes, so anything that would need quoting — or that is not a name at
   * all — must never get that far.
   */
  it("falls back to created for a property name it cannot use as a plain key", () => {
    for (const bad of ["", "   ", "two words", "a:b", "#tag", "-lead", "x\ny", 5, null]) {
      expect(sanitizeSettings({ dateProperty: bad }).dateProperty).toBe("created");
    }
    expect(sanitizeSettings({}).dateProperty).toBe("created");
  });
});

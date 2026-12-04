import { moment } from "obsidian";
import { splitFrontmatter } from "./markdownDoc";

export interface EntryTemplateSeed {
  frontmatter: string;
  separator: string;
  body: string;
}

/** Expands the date, time and title tokens used by Periodic Notes templates. */
export function renderEntryTemplate(
  source: string,
  created: Date,
  title: string,
  filenameFormat = "YYYY-MM-DD",
): EntryTemplateSeed {
  const date = moment(created);
  const expanded = source
    .replace(/{{\s*date\s*}}/gi, () => date.format(filenameFormat))
    .replace(/{{\s*time\s*}}/gi, () => date.format("HH:mm"))
    .replace(/{{\s*title\s*}}/gi, () => title)
    .replace(/{{\s*(date|time)\s*((?:[+-]\d+)\s*[yqmwdhs])?\s*(:.+?)?\s*}}/gi, (
      _match,
      kind: string,
      calculation: string | undefined,
      customFormat: string | undefined,
    ) => {
      const value = moment(created);
      if (calculation) {
        const [, amount, unit] = /([+-]\d+)\s*([yqmwdhs])/i.exec(calculation)!;
        const units: Record<string, "year" | "quarter" | "month" | "week" | "day" | "hour" | "second"> = {
          y: "year",
          q: "quarter",
          m: "month",
          w: "week",
          d: "day",
          h: "hour",
          s: "second",
        };
        value.add(Number(amount), units[unit.toLowerCase()]);
      }
      return value.format(customFormat ? customFormat.slice(1).trim() : filenameFormat);
    })
    .replace(/{{\s*yesterday\s*}}/gi, () => moment(created).subtract(1, "day").format(filenameFormat))
    .replace(/{{\s*tomorrow\s*}}/gi, () => moment(created).add(1, "day").format(filenameFormat));

  const { frontmatter, body } = splitFrontmatter(expanded);
  if (!frontmatter) return { frontmatter: "", separator: "", body };

  if (body.startsWith("\r\n")) {
    return { frontmatter, separator: "\r\n", body: body.slice(2) };
  }
  if (body.startsWith("\n")) {
    return { frontmatter, separator: "\n", body: body.slice(1) };
  }
  return { frontmatter, separator: "", body };
}
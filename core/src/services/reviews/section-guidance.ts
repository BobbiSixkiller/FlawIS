import { DomUtils, parseDocument } from "htmlparser2";
import escape from "lodash/escape";
import { ObjectId } from "mongodb";
import type { SectionRequirement } from "../../entitites/Review";
import { sanitizeRichText } from "../../util/sanitizeRichText";

/** Existing strings were entered as plain text. Keep their line breaks and literal markup. */
export function guidanceHtml(value?: SectionRequirement) {
  if (!value) return "";
  if (typeof value === "string")
    return value.trim() ? escape(value).replace(/\r\n?|\n/g, "<br>") : "";
  return sanitizeRichText(value.html);
}

export function sectionGuidanceHtml(
  values: Record<string, SectionRequirement> = {},
) {
  return Object.fromEntries(
    Object.entries(values).map(([section, value]) => [
      section,
      guidanceHtml(value),
    ]),
  );
}

/** Store sanitized editor HTML, excluding empty editor documents. Count decoded text independently of markup. */
export function prepareSectionGuidance(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("Invalid formal requirements.");

  const stored: Record<string, { html: string }> = {};

  for (const [section, value] of Object.entries(input)) {
    if (
      !ObjectId.isValid(section) ||
      typeof value !== "string" ||
      value.length > 128_000
    )
      throw new Error("Invalid formal requirements.");

    const html = sanitizeRichText(value);
    const text = DomUtils.textContent(parseDocument(html));
    if (text.length > 2000)
      throw new Error(
        "Section guidance must contain at most 2,000 characters.",
      );
    if (text.trim()) stored[section] = { html };
  }

  return stored;
}

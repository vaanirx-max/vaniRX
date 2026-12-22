/** Turns one official drug label record (openFDA) into short reference facts for the AI. */

export type LabelRecord = Record<string, unknown>;

interface Section {
  title: string;
  /** Label fields to read, first one present wins. */
  fields: string[];
  limit: number;
}

const GUIDE_SECTIONS: Section[] = [
  { title: "Used for", fields: ["indications_and_usage", "purpose"], limit: 500 },
  { title: "How it works", fields: ["mechanism_of_action"], limit: 300 },
  { title: "How to take", fields: ["dosage_and_administration"], limit: 500 },
  { title: "Boxed warning", fields: ["boxed_warning"], limit: 500 },
  { title: "Do not use if", fields: ["contraindications", "do_not_use"], limit: 400 },
  { title: "Warnings", fields: ["warnings_and_cautions", "warnings"], limit: 700 },
  { title: "Interactions", fields: ["drug_interactions", "ask_doctor_or_pharmacist"], limit: 600 },
  { title: "Side effects", fields: ["adverse_reactions", "stop_use"], limit: 500 },
  { title: "Pregnancy and breastfeeding", fields: ["pregnancy", "pregnancy_or_breast_feeding"], limit: 300 },
  { title: "Storage", fields: ["storage_and_handling", "how_supplied"], limit: 250 },
];

const INTERACTION_SECTIONS: Section[] = [
  { title: "Interactions", fields: ["drug_interactions", "ask_doctor_or_pharmacist"], limit: 900 },
  { title: "Do not use if", fields: ["contraindications", "do_not_use"], limit: 300 },
  { title: "Boxed warning", fields: ["boxed_warning"], limit: 300 },
];

export const MAX_REFERENCE_INGREDIENTS = 6;

/** A safe search term for one ingredient, or null when the name is not usable. */
export function cleanIngredientName(raw: string): string | null {
  // Quotes or colons mean search syntax, not a medicine name.
  if (/["':]/.test(raw)) return null;
  const name = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|%)\b/gi, " ")
    .replace(/[^A-Za-z -]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return name.length >= 3 && name.length <= 60 ? name : null;
}

/** Unique, cleaned ingredient names, capped so one guide cannot trigger endless look-ups. */
export function uniqueIngredients(names: string[]): string[] {
  const seen = new Set<string>();
  for (const raw of names) {
    const name = cleanIngredientName(raw);
    if (name) seen.add(name);
    if (seen.size >= MAX_REFERENCE_INGREDIENTS) break;
  }
  return [...seen];
}

function sectionText(record: LabelRecord, fields: string[]): string {
  for (const field of fields) {
    const value = record[field];
    if (!Array.isArray(value)) continue;
    const text = value
      .filter((part): part is string => typeof part === "string")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) return text;
  }
  return "";
}

function clip(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const lastStop = cut.lastIndexOf(". ");
  return `${lastStop > limit / 2 ? cut.slice(0, lastStop + 1) : cut} …`;
}

/** The label facts for one ingredient as plain text; empty when the record has none of them. */
export function summarizeLabel(
  ingredient: string,
  record: LabelRecord,
  mode: "guide" | "interactions" = "guide",
): string {
  const sections = mode === "guide" ? GUIDE_SECTIONS : INTERACTION_SECTIONS;
  const lines = sections.flatMap((section) => {
    const text = sectionText(record, section.fields);
    return text ? [`- ${section.title}: ${clip(text, section.limit)}`] : [];
  });
  return lines.length > 0 ? `### ${ingredient}\n${lines.join("\n")}` : "";
}

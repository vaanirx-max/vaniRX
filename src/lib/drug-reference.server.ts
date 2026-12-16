import { summarizeLabel, uniqueIngredients, type LabelRecord } from "./drug-reference";

const LABEL_URL = "https://api.fda.gov/drug/label.json";
const LOOKUP_TIMEOUT_MS = 6000;

async function searchLabel(search: string): Promise<LabelRecord | null> {
  const url = new URL(LABEL_URL);
  url.searchParams.set("search", search);
  url.searchParams.set("limit", "1");
  // Optional: a free openFDA key lifts the daily look-up limit.
  const apiKey = process.env["OPENFDA_API_KEY"];
  if (apiKey) url.searchParams.set("api_key", apiKey);

  const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`openFDA responded ${response.status}`);
  const body = (await response.json()) as { results?: unknown };
  const first = Array.isArray(body.results) ? (body.results[0] as unknown) : null;
  return first !== null && typeof first === "object" ? (first as LabelRecord) : null;
}

async function findLabel(ingredient: string): Promise<LabelRecord | null> {
  // Single-ingredient products first, then any product that contains it.
  return (
    (await searchLabel(`openfda.generic_name.exact:"${ingredient.toUpperCase()}"`)) ??
    (await searchLabel(`openfda.generic_name:"${ingredient}"`)) ??
    (await searchLabel(`openfda.substance_name:"${ingredient}"`))
  );
}

/**
 * Official label facts for the given ingredients, as text for the AI prompt.
 * Empty when nothing was found or the records could not be reached.
 */
export async function loadReferenceFacts(
  ingredients: string[],
  mode: "guide" | "interactions" = "guide",
): Promise<string> {
  const names = uniqueIngredients(ingredients);
  const blocks = await Promise.all(
    names.map(async (name) => {
      try {
        const record = await findLabel(name);
        return record ? summarizeLabel(name, record, mode) : "";
      } catch (error) {
        console.error("[vanirx] label look-up failed", name, error);
        return "";
      }
    }),
  );
  const found = blocks.filter(Boolean);
  console.log(`[vanirx] label records found for ${found.length} of ${names.length} ingredients`);
  return found.join("\n\n");
}

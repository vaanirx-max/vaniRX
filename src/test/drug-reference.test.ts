import { describe, expect, it } from "vitest";
import {
  MAX_REFERENCE_INGREDIENTS,
  cleanIngredientName,
  summarizeLabel,
  uniqueIngredients,
} from "@/lib/drug-reference";

describe("drug reference", () => {
  it("reduces an ingredient to a plain search name", () => {
    expect(cleanIngredientName("Amoxicillin 500mg (as trihydrate)")).toBe("amoxicillin");
    expect(cleanIngredientName('x" OR 1:1')).toBeNull();
  });

  it("looks each ingredient up once and caps the number of look-ups", () => {
    expect(uniqueIngredients(["Paracetamol", "paracetamol 250 mg", "Domperidone"])).toEqual([
      "paracetamol",
      "domperidone",
    ]);
    const many = ["aaa", "bbb", "ccc", "ddd", "eee", "fff", "ggg", "hhh"];
    expect(uniqueIngredients(many)).toHaveLength(MAX_REFERENCE_INGREDIENTS);
  });

  it("keeps the label's own wording for use, interactions and storage", () => {
    const text = summarizeLabel("telmisartan", {
      indications_and_usage: ["Treatment of hypertension."],
      drug_interactions: ["NSAIDs: increased risk of renal impairment."],
      storage_and_handling: ["Store at 25°C."],
    });
    expect(text).toContain("### telmisartan");
    expect(text).toContain("Used for: Treatment of hypertension.");
    expect(text).toContain("Interactions: NSAIDs: increased risk of renal impairment.");
    expect(text).toContain("Storage: Store at 25°C.");
  });

  it("returns nothing when the record has no usable sections", () => {
    expect(summarizeLabel("x", { spl_product_data_elements: ["x"] })).toBe("");
  });
});

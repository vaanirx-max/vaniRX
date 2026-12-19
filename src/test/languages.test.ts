import { describe, expect, it } from "vitest";
import { checkedMessages, createTranslator, MESSAGES } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/vanirx";

const lang = (code: string) => {
  const found = LANGUAGES.find((l) => l.code === code);
  if (!found) throw new Error(`missing language ${code}`);
  return found;
};

describe("languages", () => {
  it("offers all 22 scheduled Indian languages", () => {
    const indian = LANGUAGES.filter((l) => l.code.endsWith("-IN"));
    expect(indian).toHaveLength(22);
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
  });

  it("gives every language interface text to start with", () => {
    for (const l of LANGUAGES) expect(MESSAGES[l.ui]).toBeDefined();
  });

  it("uses a language's own loaded text and rejects entries that lose a placeholder", () => {
    const loaded = checkedMessages({
      "nav.scan": "ಸ್ಕ್ಯಾನ್",
      "cabinet.count": "no placeholder here",
      "not.a.key": "x",
    });
    expect(loaded).toEqual({ "nav.scan": "ಸ್ಕ್ಯಾನ್" });
    const t = createTranslator(lang("kn-IN"), loaded);
    expect(t("nav.scan")).toBe("ಸ್ಕ್ಯಾನ್");
    expect(t("cabinet.count", { count: 3 })).toBe("3 saved");
  });
});

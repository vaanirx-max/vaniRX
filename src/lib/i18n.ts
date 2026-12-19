import { EN, type MessageKey, type Messages } from "./i18n-en";
import { TRANSLATIONS } from "./i18n-translations";
import type { Language } from "./vanirx";

export type { MessageKey, Messages };

type BundledCode = "en-US" | keyof typeof TRANSLATIONS;
export const MESSAGES: Record<BundledCode, Messages> = { "en-US": EN, ...TRANSLATIONS };

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** The {name} placeholders in a text, sorted, for comparing a translation with its source. */
export function placeholdersOf(text: string): string {
  return (text.match(/\{\w+\}/g) ?? []).sort().join(",");
}

/** Keeps only translated entries that are real keys, non-empty and keep their placeholders. */
export function checkedMessages(raw: Record<string, unknown>): Partial<Messages> {
  const checked: Partial<Messages> = {};
  for (const key of Object.keys(EN) as MessageKey[]) {
    const value = raw[key];
    if (typeof value !== "string") continue;
    const text = value.trim();
    if (text && text.length <= 600 && placeholdersOf(text) === placeholdersOf(EN[key])) {
      checked[key] = text;
    }
  }
  return checked;
}

/** Changes whenever the English text does, so stored translations are refreshed. */
export const INTERFACE_TEXT_VERSION = String(
  Object.values(EN).reduce((sum, text) => (sum * 31 + text.length) % 1_000_003, Object.keys(EN).length),
);

/**
 * Interface text in one language; {name} placeholders are filled from vars.
 * Languages without bundled text use `loaded` first, then the bundled language named by `ui`.
 */
export function createTranslator(lang: Language, loaded?: Partial<Messages> | null): Translate {
  const bundled = MESSAGES[lang.ui];
  const own = lang.ui === lang.code ? null : loaded;
  return (key, vars) => {
    const template = own?.[key] || bundled[key] || EN[key];
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars[name];
      return value === undefined ? match : String(value);
    });
  };
}

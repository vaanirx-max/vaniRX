import { EN, type MessageKey, type Messages } from "./i18n-en";
import { TRANSLATIONS } from "./i18n-translations";
import type { LanguageCode } from "./vanirx";

export type { MessageKey, Messages };

export const MESSAGES: Record<LanguageCode, Messages> = { "en-US": EN, ...TRANSLATIONS };

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Interface text in one language; {name} placeholders are filled from vars. */
export function createTranslator(code: LanguageCode): Translate {
  const messages = MESSAGES[code];
  return (key, vars) => {
    const template = messages[key] || EN[key];
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars[name];
      return value === undefined ? match : String(value);
    });
  };
}

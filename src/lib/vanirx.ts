import { z } from "zod";

type BundledUi = "en-US" | "hi-IN" | "mr-IN" | "ta-IN" | "te-IN" | "bn-IN" | "gu-IN" | "es-ES";

interface LanguageDef {
  code: string;
  label: string;
  native: string;
  /** Interface text shipped with the app, shown until this language's own text has loaded. */
  ui: BundledUi;
  /** Code for the AI voice; left out when the voice has no setting for this language. */
  speech?: string;
  /** Script the AI must write in, for languages written in more than one. */
  script?: string;
  rtl?: true;
}

const LANGUAGE_LIST = [
  { code: "en-US", label: "English", native: "English", ui: "en-US", speech: "en" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी", ui: "hi-IN", speech: "hi" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা", ui: "bn-IN", speech: "bn" },
  { code: "mr-IN", label: "Marathi", native: "मराठी", ui: "mr-IN", speech: "mr" },
  { code: "te-IN", label: "Telugu", native: "తెలుగు", ui: "te-IN", speech: "te" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்", ui: "ta-IN", speech: "ta" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી", ui: "gu-IN", speech: "gu" },
  { code: "ur-IN", label: "Urdu", native: "اردو", ui: "hi-IN", speech: "ur", rtl: true },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ", ui: "en-US", speech: "kn" },
  { code: "or-IN", label: "Odia", native: "ଓଡ଼ିଆ", ui: "en-US" },
  { code: "ml-IN", label: "Malayalam", native: "മലയാളം", ui: "en-US", speech: "ml" },
  { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ", ui: "hi-IN", speech: "pa", script: "Gurmukhi" },
  { code: "as-IN", label: "Assamese", native: "অসমীয়া", ui: "bn-IN", speech: "as" },
  { code: "mai-IN", label: "Maithili", native: "मैथिली", ui: "hi-IN", script: "Devanagari" },
  { code: "sat-IN", label: "Santali", native: "संताली", ui: "hi-IN", script: "Devanagari" },
  { code: "ks-IN", label: "Kashmiri", native: "کٲشُر", ui: "hi-IN", script: "Perso-Arabic", rtl: true },
  { code: "ne-IN", label: "Nepali", native: "नेपाली", ui: "hi-IN", speech: "ne" },
  { code: "kok-IN", label: "Konkani", native: "कोंकणी", ui: "mr-IN", script: "Devanagari" },
  { code: "sd-IN", label: "Sindhi", native: "सिन्धी", ui: "hi-IN", speech: "sd", script: "Devanagari" },
  { code: "doi-IN", label: "Dogri", native: "डोगरी", ui: "hi-IN", script: "Devanagari" },
  { code: "mni-IN", label: "Manipuri", native: "মৈতৈলোন্", ui: "bn-IN", script: "Bengali" },
  { code: "brx-IN", label: "Bodo", native: "बड़ो", ui: "hi-IN", script: "Devanagari" },
  { code: "sa-IN", label: "Sanskrit", native: "संस्कृतम्", ui: "hi-IN" },
  { code: "es-ES", label: "Spanish", native: "Español", ui: "es-ES", speech: "es" },
] as const satisfies readonly LanguageDef[];

export type LanguageCode = (typeof LANGUAGE_LIST)[number]["code"];
export interface Language extends LanguageDef {
  code: LanguageCode;
}
export const LANGUAGES: readonly Language[] = LANGUAGE_LIST;

const FIRST_LANGUAGE = LANGUAGE_LIST[0];
export const DEFAULT_LANGUAGE: Language = FIRST_LANGUAGE;

/** How the AI is told which language to write in. */
export function languagePromptName(lang: Language): string {
  return `${lang.label} (${lang.native})${lang.script ? `, written in ${lang.script} script` : ""}`;
}

const languageCodes = LANGUAGE_LIST.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];
export const languageCodeSchema = z.enum(languageCodes);

export function getLanguage(code: LanguageCode): Language {
  return LANGUAGES.find((l) => l.code === code) ?? DEFAULT_LANGUAGE;
}

/** The supported language for a stored code, or null when the code is unknown. */
export function findLanguage(code: string | null | undefined): Language | null {
  return LANGUAGES.find((l) => l.code === code) ?? null;
}

/** Longest image (as a data URL) the server accepts; the browser shrinks photos well below this. */
export const MAX_IMAGE_DATA_URL_LENGTH = 6_000_000;
export const MAX_QUESTION_LENGTH = 2000;

export const analyzeInputSchema = z
  .object({
    languageCode: languageCodeSchema,
    question: z.string().trim().max(MAX_QUESTION_LENGTH),
    imageDataUrl: z
      .string()
      .max(MAX_IMAGE_DATA_URL_LENGTH)
      .regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/)
      .nullable(),
  })
  .refine((v) => v.imageDataUrl !== null || v.question.length > 0, {
    message: "A photo or a question is required",
  });
export type AnalyzeInput = z.infer<typeof analyzeInputSchema>;

export const cabinetCheckInputSchema = z.object({
  languageCode: languageCodeSchema,
  medicines: z.array(z.string().trim().min(1).max(300)).min(2).max(60),
  /** English ingredient names for the official record look-up. */
  ingredients: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
});
export type CabinetCheckInput = z.infer<typeof cabinetCheckInputSchema>;

/** Written by the AI in a dose slot when nothing is taken at that time. */
export const NO_DOSE = "0";

// The fields with defaults were added later; guides saved before them still load.
export const medicineSchema = z.object({
  name: z.string(),
  genericComposition: z.string(),
  /** Active ingredients in English, used to look the medicine up in official records. */
  ingredientsEnglish: z.array(z.string()).default([]),
  brandNames: z.array(z.string()).default([]),
  medicineType: z.string().default(""),
  plainPurpose: z.string(),
  howItWorks: z.string().default(""),
  morningDose: z.string(),
  afternoonDose: z.string(),
  nightDose: z.string(),
  foodInstruction: z.string(),
  duration: z.string(),
  howToTake: z.string().default(""),
  missedDose: z.string().default(""),
  storage: z.string().default(""),
  precautions: z.array(z.string()).default([]),
});
export type Medicine = z.infer<typeof medicineSchema>;

export const analysisSchema = z.object({
  title: z.string(),
  directAnswer: z.string(),
  medicines: z.array(medicineSchema),
  sideEffects: z.object({
    common: z.array(z.string()),
    seekDoctorImmediately: z.array(z.string()),
  }),
  interactions: z.array(
    z.object({
      interactingAgent: z.string(),
      riskLevel: z.string(),
      explanation: z.string(),
    }),
  ),
  caregiverTips: z.array(z.string()),
  disclaimer: z.string(),
  voiceSummaryScript: z.string(),
});
export type Analysis = z.infer<typeof analysisSchema>;

/** Largest guide (as JSON text) the server will translate. */
export const MAX_GUIDE_JSON_LENGTH = 40_000;

export const translateInputSchema = z.object({
  languageCode: languageCodeSchema,
  analysis: analysisSchema.refine((a) => JSON.stringify(a).length <= MAX_GUIDE_JSON_LENGTH, {
    message: "Guide is too long to translate",
  }),
});
export type TranslateInput = z.infer<typeof translateInputSchema>;

/** Longest text read aloud in one go. */
export const MAX_NARRATION_LENGTH = 3000;

export const narrateInputSchema = z.object({
  languageCode: languageCodeSchema,
  text: z.string().trim().min(1).max(MAX_NARRATION_LENGTH),
});
export type NarrateInput = z.infer<typeof narrateInputSchema>;
export type NarrateResult =
  | { ok: true; audioBase64: string; mimeType: string }
  | { ok: false; reason: AiFailure };

export const guideSchema = analysisSchema.extend({
  id: z.string(),
  timestamp: z.string(),
  languageLabel: z.string(),
  languageCode: z.string(),
  thumbnail: z.string().nullable(),
});
/** One explained scan, as shown on the Guide tab and kept in the cabinet. */
export type Guide = z.infer<typeof guideSchema>;

export type AiFailure = "credits" | "busy" | "failed";
export type AnalyzeResult = { ok: true; analysis: Analysis } | { ok: false; reason: AiFailure };
export const interfaceTextInputSchema = z.object({ languageCode: languageCodeSchema });
export type InterfaceTextInput = z.infer<typeof interfaceTextInputSchema>;
/** Interface text keyed like the English dictionary; only checked entries are returned. */
export type InterfaceTextResult =
  | { ok: true; messages: Record<string, string> }
  | { ok: false; reason: AiFailure };

export type CabinetCheckResult = { ok: true; text: string } | { ok: false; reason: AiFailure };

/** True when a dose slot (morning / afternoon / night) actually has a dose in it. */
export function isDoseActive(dose: string | undefined | null): boolean {
  if (!dose) return false;
  const clean = dose.trim().toLowerCase();
  return (
    clean !== "" &&
    clean !== "0" &&
    clean !== "none" &&
    clean !== "no" &&
    clean !== "-" &&
    !clean.startsWith("0 ")
  );
}

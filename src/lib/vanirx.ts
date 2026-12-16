import { z } from "zod";

export const LANGUAGES = [
  { code: "en-US", label: "English", native: "English" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "mr-IN", label: "Marathi", native: "मराठी" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "te-IN", label: "Telugu", native: "తెలుగు" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
  { code: "es-ES", label: "Spanish", native: "Español" },
] as const;

export type Language = (typeof LANGUAGES)[number];
export type LanguageCode = Language["code"];

export const DEFAULT_LANGUAGE: Language = LANGUAGES[0];

const languageCodes = LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];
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

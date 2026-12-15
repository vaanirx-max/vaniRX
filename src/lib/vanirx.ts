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
});
export type CabinetCheckInput = z.infer<typeof cabinetCheckInputSchema>;

export const medicineSchema = z.object({
  name: z.string(),
  genericComposition: z.string(),
  plainPurpose: z.string(),
  morningDose: z.string(),
  afternoonDose: z.string(),
  nightDose: z.string(),
  foodInstruction: z.string(),
  duration: z.string(),
});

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

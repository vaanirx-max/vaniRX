import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import {
  analysisSchema,
  getLanguage,
  type AiFailure,
  type AnalyzeInput,
  type AnalyzeResult,
  type CabinetCheckInput,
  type CabinetCheckResult,
} from "./vanirx";

const MODEL = "google/gemini-3-flash-preview";

const stringArray = { type: "array", items: { type: "string" } } as const;

const ANALYSIS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string", description: "Short summary title of the prescription or query" },
    directAnswer: {
      type: "string",
      description: "Direct, empathetic answer to the user specific question or overview",
    },
    medicines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          genericComposition: { type: "string" },
          plainPurpose: {
            type: "string",
            description: "Simple explanation of what this medicine treats",
          },
          morningDose: { type: "string", description: "e.g., 1 Tablet, or 0 / None" },
          afternoonDose: { type: "string", description: "e.g., 0 / None" },
          nightDose: { type: "string", description: "e.g., 1 Tablet" },
          foodInstruction: {
            type: "string",
            description: "e.g., After Food, Before Breakfast, SOS",
          },
          duration: { type: "string", description: "e.g., 5 days, 30 days, or As needed" },
        },
        required: [
          "name",
          "genericComposition",
          "plainPurpose",
          "morningDose",
          "afternoonDose",
          "nightDose",
          "foodInstruction",
          "duration",
        ],
      },
    },
    sideEffects: {
      type: "object",
      additionalProperties: false,
      properties: { common: stringArray, seekDoctorImmediately: stringArray },
      required: ["common", "seekDoctorImmediately"],
    },
    interactions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          interactingAgent: { type: "string", description: "Drug, food, or alcohol name" },
          riskLevel: { type: "string", enum: ["High", "Moderate", "Low"] },
          explanation: { type: "string" },
        },
        required: ["interactingAgent", "riskLevel", "explanation"],
      },
    },
    caregiverTips: stringArray,
    disclaimer: { type: "string" },
    voiceSummaryScript: {
      type: "string",
      description: "Natural, warm spoken narration in the selected language for TTS playback",
    },
  },
  required: [
    "title",
    "directAnswer",
    "medicines",
    "sideEffects",
    "interactions",
    "caregiverTips",
    "disclaimer",
    "voiceSummaryScript",
  ],
};

function failureReason(error: unknown): AiFailure {
  if (error instanceof GatewayError) {
    console.error("[vanirx] AI gateway error", error.code, error.httpStatus, error.ids);
    if (error.httpStatus === 402) return "credits";
    if (error.httpStatus === 429) return "busy";
  } else {
    console.error("[vanirx] AI call failed", error);
  }
  return "failed";
}

/** Model replies sometimes wrap JSON in a ```json fence; strip it before parsing. */
function stripFence(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  return fenced?.[1] ?? trimmed;
}

export async function analyzeMedication(input: AnalyzeInput): Promise<AnalyzeResult> {
  const lang = getLanguage(input.languageCode);
  const langName = `${lang.label} (${lang.native})`;

  const systemPrompt = `You are VaniRx, a compassionate, crystal-clear clinical pharmacist and patient educator.
Your job is to analyze medicine strips, boxes, handwritten prescriptions, or patient medication questions, and explain them simply so an elderly patient or caregiver can understand safely.

CRITICAL LANGUAGE RULE:
ALL text values in your JSON output MUST be written in ${langName}. Keep medicine brand/generic names recognizable (you may transliterate or include English name in brackets if helpful for pharmacy identification).
The "voiceSummaryScript" field MUST be a warm, natural, easy-to-follow spoken narration script in ${langName} summarizing what the medicines are for, exact morning/afternoon/night schedule, food rules, and top safety warnings. Avoid symbols like asterisks or markdown in "voiceSummaryScript" so Text-to-Speech reads it smoothly.

Be accurate, cautious, and clear. If handwriting or image details are partly unclear, explicitly advise verifying with a pharmacist/doctor.`;

  let userPrompt = `Analyze the provided medication information and answer any patient question in ${langName}.`;
  if (input.question) {
    userPrompt += `\nPatient/Caregiver Question: "${input.question}"`;
  }

  try {
    const stream = await streamChatCompletion({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: input.imageDataUrl
            ? [
                { type: "text", text: userPrompt },
                { type: "image_url", image_url: { url: input.imageDataUrl } },
              ]
            : userPrompt,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "medication_guide", strict: true, schema: ANALYSIS_JSON_SCHEMA },
      },
    });

    let text = "";
    for await (const event of stream) {
      if ("choices" in event) {
        text += event.choices[0]?.delta.content ?? "";
      }
    }
    if (!text.trim()) {
      console.error("[vanirx] empty analysis response");
      return { ok: false, reason: "failed" };
    }

    const parsed = analysisSchema.safeParse(JSON.parse(stripFence(text)));
    if (!parsed.success) {
      console.error("[vanirx] analysis did not match the expected shape", parsed.error.issues);
      return { ok: false, reason: "failed" };
    }
    return { ok: true, analysis: parsed.data };
  } catch (error) {
    return { ok: false, reason: failureReason(error) };
  }
}

export async function checkCabinetInteractions(
  input: CabinetCheckInput,
): Promise<CabinetCheckResult> {
  const lang = getLanguage(input.languageCode);
  const prompt = `As a clinical pharmacist, check for potential drug-to-drug interactions or duplicate ingredients across these saved patient medications: ${input.medicines.join(", ")}. Respond in ${lang.label} (${lang.native}) in 3-4 short, clear, bullet-style sentences suitable for a patient. Use plain text only, without markdown symbols such as asterisks, so it can be read aloud.`;

  try {
    const stream = await streamChatCompletion({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
    });
    let text = "";
    for await (const event of stream) {
      if ("choices" in event) {
        text += event.choices[0]?.delta.content ?? "";
      }
    }
    const clean = text.trim();
    if (!clean) return { ok: false, reason: "failed" };
    return { ok: true, text: clean };
  } catch (error) {
    return { ok: false, reason: failureReason(error) };
  }
}

import { createServerFn } from "@tanstack/react-start";
import {
  analyzeInputSchema,
  cabinetCheckInputSchema,
  interfaceTextInputSchema,
  narrateInputSchema,
  translateInputSchema,
} from "./vanirx";
import {
  analyzeMedication,
  checkCabinetInteractions,
  narrateText,
  translateGuide,
  translateInterface,
} from "./vanirx.server";

export const explainMedication = createServerFn({ method: "POST" })
  .inputValidator((d) => analyzeInputSchema.parse(d))
  .handler(async ({ data }) => analyzeMedication(data));

export const translateMedicationGuide = createServerFn({ method: "POST" })
  .inputValidator((d) => translateInputSchema.parse(d))
  .handler(async ({ data }) => translateGuide(data));

export const narrate = createServerFn({ method: "POST" })
  .inputValidator((d) => narrateInputSchema.parse(d))
  .handler(async ({ data }) => narrateText(data));

export const checkCabinet = createServerFn({ method: "POST" })
  .inputValidator((d) => cabinetCheckInputSchema.parse(d))
  .handler(async ({ data }) => checkCabinetInteractions(data));

export const loadInterfaceText = createServerFn({ method: "POST" })
  .inputValidator((d) => interfaceTextInputSchema.parse(d))
  .handler(async ({ data }) => translateInterface(data));

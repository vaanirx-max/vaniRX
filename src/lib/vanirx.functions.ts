import { createServerFn } from "@tanstack/react-start";
import { analyzeInputSchema, cabinetCheckInputSchema } from "./vanirx";
import { analyzeMedication, checkCabinetInteractions } from "./vanirx.server";

export const explainMedication = createServerFn({ method: "POST" })
  .inputValidator((d) => analyzeInputSchema.parse(d))
  .handler(async ({ data }) => analyzeMedication(data));

export const checkCabinet = createServerFn({ method: "POST" })
  .inputValidator((d) => cabinetCheckInputSchema.parse(d))
  .handler(async ({ data }) => checkCabinetInteractions(data));

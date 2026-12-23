import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeMedication } from "@/lib/vanirx.server";

vi.mock("@/lib/drug-reference.server", () => ({ loadReferenceFacts: vi.fn(async () => "") }));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const input = { languageCode: "hi-IN" as const, question: "Explain paracetamol", imageDataUrl: null };
const analysis = {
  title: "दवा की जानकारी", directAnswer: "पैरासिटामोल बुखार कम करता है।", medicines: [],
  sideEffects: { common: [], seekDoctorImmediately: [] }, interactions: [], caregiverTips: [],
  disclaimer: "डॉक्टर से सलाह लें।", voiceSummaryScript: "दवा की जानकारी।",
};

function connected() {
  vi.stubEnv("UDC_VANIRX_GEMINI_API_KEY", "test-only-connection");
  vi.stubEnv("LOVABLE_API_KEY", "test-only-workspace");
}
function reply(text: string) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
}

describe("owner Gemini connection", () => {
  it("returns a guide in the selected language through the secure connection", async () => {
    connected();
    const fetchMock = vi.fn().mockResolvedValueOnce(reply('{"ingredients":["acetaminophen"]}'))
      .mockResolvedValueOnce(reply(JSON.stringify(analysis)));
    vi.stubGlobal("fetch", fetchMock);
    expect(await analyzeMedication(input)).toEqual({ ok: true, analysis });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const request = fetchMock.mock.calls[1];
    expect(String(request?.[0])).toContain("connector-gateway.lovable.dev/udc_vanirx_gemini/");
    const body = JSON.parse(String(request?.[1]?.body));
    expect(body.systemInstruction.parts[0].text).toContain("Hindi (हिन्दी)");
  });

  it("stops on exhausted Gemini quota instead of repeating the paid request", async () => {
    connected();
    const fetchMock = vi.fn().mockResolvedValue(new Response("provider failure", { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await analyzeMedication(input)).toEqual({ ok: false, reason: "busy" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not turn malformed output into a medicine guide", async () => {
    connected();
    const fetchMock = vi.fn().mockResolvedValueOnce(reply('{"ingredients":[]}'))
      .mockResolvedValueOnce(reply('{"title":"incomplete"}'));
    vi.stubGlobal("fetch", fetchMock);
    expect(await analyzeMedication(input)).toEqual({ ok: false, reason: "failed" });
  });
});

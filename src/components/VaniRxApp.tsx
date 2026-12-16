import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, FolderHeart, Globe, ScanLine, Stethoscope, type LucideIcon } from "lucide-react";
import { z } from "zod";
import { CabinetTab } from "@/components/vanirx/CabinetTab";
import { GuideTab } from "@/components/vanirx/GuideTab";
import { LanguageSheet } from "@/components/vanirx/LanguageSheet";
import { ScanTab } from "@/components/vanirx/ScanTab";
import { useNarration } from "@/hooks/use-narration";
import { createTranslator, type MessageKey } from "@/lib/i18n";
import { getSpeechRecognition, type SpeechRecognitionLike } from "@/lib/speech-recognition";
import {
  checkCabinet,
  explainMedication,
  translateMedicationGuide,
} from "@/lib/vanirx.functions";
import {
  DEFAULT_LANGUAGE,
  findLanguage,
  guideSchema,
  type AiFailure,
  type Guide,
  type Language,
} from "@/lib/vanirx";
import { prepareImage } from "@/lib/vanirx-image";

const CABINET_STORAGE_KEY = "vanirx_cabinet_v1";
const LANGUAGE_STORAGE_KEY = "vanirx_language_v1";

type Tab = "scan" | "result" | "cabinet";

const FAILURE_KEYS: Record<AiFailure, MessageKey> = {
  credits: "error.credits",
  busy: "error.busy",
  failed: "error.failed",
};

const TABS: { id: Tab; label: MessageKey; icon: LucideIcon }[] = [
  { id: "scan", label: "nav.scan", icon: ScanLine },
  { id: "result", label: "nav.guide", icon: FileText },
  { id: "cabinet", label: "nav.cabinet", icon: FolderHeart },
];

function readCabinet(): Guide[] {
  try {
    const stored = localStorage.getItem(CABINET_STORAGE_KEY);
    if (!stored) return [];
    const parsed = z.array(z.unknown()).safeParse(JSON.parse(stored));
    if (!parsed.success) return [];
    return parsed.data.flatMap((entry) => {
      const guide = guideSchema.safeParse(entry);
      return guide.success ? [guide.data] : [];
    });
  } catch {
    return [];
  }
}

function writeCabinet(items: Guide[]): boolean {
  try {
    localStorage.setItem(CABINET_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function VaniRxApp() {
  const [activeTab, setActiveTab] = useState<Tab>("scan");
  const [selectedLang, setSelectedLang] = useState<Language>(DEFAULT_LANGUAGE);
  const [showLanguages, setShowLanguages] = useState(false);
  const t = useMemo(() => createTranslator(selectedLang.code), [selectedLang.code]);

  // Scan inputs
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<MessageKey | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<MessageKey | null>(null);

  // Guide
  const [resultData, setResultData] = useState<Guide | null>(null);
  const [translatingKey, setTranslatingKey] = useState<string | null>(null);
  const [failedTranslationKey, setFailedTranslationKey] = useState<string | null>(null);

  // Cabinet (kept on this device)
  const [savedMeds, setSavedMeds] = useState<Guide[]>([]);
  const [storageFull, setStorageFull] = useState(false);
  const [cabinetCheck, setCabinetCheck] = useState<{ text: string } | "failed" | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const narration = useNarration();
  const stopNarration = narration.stop;

  // AI calls run on the server
  const explain = useServerFn(explainMedication);
  const explainMutation = useMutation({ mutationFn: explain });
  const translate = useServerFn(translateMedicationGuide);
  const runCabinetCheck = useServerFn(checkCabinet);
  const cabinetMutation = useMutation({ mutationFn: runCabinetCheck });

  useEffect(() => {
    setSavedMeds(readCabinet());
    try {
      const stored = findLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY));
      if (stored) setSelectedLang(stored);
    } catch {
      // Storage is blocked: start in the default language.
    }
  }, []);

  useEffect(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i]?.[0]?.transcript ?? "";
      }
      setQuestionText(transcript);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setVoiceError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "voice.denied"
          : "voice.paused",
      );
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
      recognitionRef.current = null;
    };
  }, []);

  const selectLanguage = (lang: Language) => {
    setShowLanguages(false);
    if (lang.code === selectedLang.code) return;
    stopNarration();
    setSelectedLang(lang);
    setCabinetCheck(null);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang.code);
    } catch {
      // The choice still holds until the app is closed.
    }
  };

  // A guide written in another language is translated into the chosen one.
  const translationKey =
    resultData && resultData.languageCode !== selectedLang.code
      ? `${resultData.id}|${selectedLang.code}`
      : null;

  useEffect(() => {
    if (!resultData || !translationKey || failedTranslationKey === translationKey) return;
    let cancelled = false;
    const source = resultData;
    const target = selectedLang;
    setTranslatingKey(translationKey);
    stopNarration();
    translate({ data: { languageCode: target.code, analysis: source } })
      .then((response) => {
        if (cancelled) return;
        if (!response.ok) {
          setFailedTranslationKey(translationKey);
          return;
        }
        const translated: Guide = {
          ...response.analysis,
          id: source.id,
          timestamp: source.timestamp,
          thumbnail: source.thumbnail,
          languageLabel: target.native,
          languageCode: target.code,
        };
        setResultData(translated);
        setSavedMeds((previous) => {
          if (!previous.some((m) => m.id === source.id)) return previous;
          const next = previous.map((m) => (m.id === source.id ? translated : m));
          writeCabinet(next);
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) setFailedTranslationKey(translationKey);
      })
      .finally(() => {
        if (!cancelled) setTranslatingKey(null);
      });
    return () => {
      cancelled = true;
      setTranslatingKey(null);
    };
    // The key names the guide and the language; the guide object itself changes when translated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [translationKey, failedTranslationKey]);

  const toggleMicrophone = () => {
    setVoiceError(null);
    const recognition = recognitionRef.current;
    if (!recognition) {
      setVoiceError("voice.unavailable");
      return;
    }
    if (isListening) {
      recognition.stop();
      setIsListening(false);
      return;
    }
    stopNarration();
    try {
      recognition.lang = selectedLang.code;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceError("voice.startFailed");
    }
  };

  const handlePickFile = (file: File) => {
    setAnalysisError(null);
    if (!file.type.startsWith("image/")) {
      setAnalysisError("error.notImage");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImagePreview(reader.result);
    };
    reader.onerror = () => setAnalysisError("error.photoOpen");
    reader.readAsDataURL(file);
  };

  const clearInputs = () => {
    setImagePreview(null);
    setQuestionText("");
    setAnalysisError(null);
    setVoiceError(null);
  };

  const handleAnalyze = async () => {
    const question = questionText.trim();
    if (!imagePreview && !question) {
      setAnalysisError("error.needInput");
      return;
    }
    stopNarration();
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    setIsAnalyzing(true);
    setAnalysisError(null);
    const lang = selectedLang;

    try {
      let prepared: { scan: string; thumbnail: string } | null = null;
      if (imagePreview) {
        try {
          prepared = await prepareImage(imagePreview);
        } catch {
          setAnalysisError("error.photoOpen");
          return;
        }
      }

      const response = await explainMutation.mutateAsync({
        data: {
          languageCode: lang.code,
          question: question.slice(0, 2000),
          imageDataUrl: prepared?.scan ?? null,
        },
      });
      if (!response.ok) {
        setAnalysisError(FAILURE_KEYS[response.reason]);
        return;
      }

      setResultData({
        ...response.analysis,
        id: Date.now().toString(),
        timestamp: new Date().toLocaleDateString(lang.code, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        languageLabel: lang.native,
        languageCode: lang.code,
        thumbnail: prepared?.thumbnail ?? null,
      });
      setActiveTab("result");
    } catch {
      setAnalysisError("error.failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const persistCabinet = (updated: Guide[]) => {
    setSavedMeds(updated);
    setCabinetCheck(null);
    setStorageFull(!writeCabinet(updated));
  };

  const toggleSave = () => {
    if (!resultData) return;
    const exists = savedMeds.some((m) => m.id === resultData.id);
    persistCabinet(
      exists ? savedMeds.filter((m) => m.id !== resultData.id) : [resultData, ...savedMeds],
    );
  };

  const handleCabinetCheck = async () => {
    if (savedMeds.length < 2 || cabinetMutation.isPending) return;
    stopNarration();
    setCabinetCheck(null);

    const medicines = savedMeds
      .flatMap((entry) =>
        entry.medicines.length > 0
          ? entry.medicines.map((m) => `${m.name} (${m.genericComposition})`)
          : [entry.title],
      )
      .map((name) => name.trim().slice(0, 300))
      .filter((name) => name.length > 0)
      .slice(0, 60);
    const ingredients = [
      ...new Set(
        savedMeds
          .flatMap((entry) => entry.medicines.flatMap((m) => m.ingredientsEnglish))
          .map((name) => name.trim().toLowerCase().slice(0, 60))
          .filter((name) => name.length > 0),
      ),
    ].slice(0, 12);

    try {
      const response = await cabinetMutation.mutateAsync({
        data: { languageCode: selectedLang.code, medicines, ingredients },
      });
      setCabinetCheck(response.ok ? { text: response.text } : "failed");
    } catch {
      setCabinetCheck("failed");
    }
  };

  const openTab = (tab: Tab) => {
    if (tab !== activeTab) stopNarration();
    setActiveTab(tab);
  };

  const isSaved = resultData !== null && savedMeds.some((m) => m.id === resultData.id);
  const guideLanguage = findLanguage(resultData?.languageCode)?.code ?? selectedLang.code;
  const languageButtonLabel = `${t("lang.change")}: ${selectedLang.native}`;

  const brand = (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <span className="bg-brand-gradient flex size-11 shrink-0 items-center justify-center rounded-2xl text-primary-foreground shadow-glow">
        <Stethoscope className="size-5.5" />
      </span>
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold leading-tight tracking-tight text-foreground">
          VaniRx
        </h1>
        <p className="truncate text-xs font-semibold text-muted-foreground">{t("app.tagline")}</p>
      </div>
    </div>
  );

  return (
    <div
      lang={selectedLang.code}
      className="bg-aurora relative flex h-dvh w-full flex-col overflow-hidden text-foreground md:flex-row"
    >
      {/* Phone: top bar */}
      <header className="glass-strong z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-b-3xl border-x-0 border-t-0 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:hidden">
        {brand}
        <button
          type="button"
          onClick={() => setShowLanguages(true)}
          aria-label={languageButtonLabel}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-card/80 px-3.5 text-sm font-bold text-foreground transition-colors hover:border-primary/50"
        >
          <Globe className="size-4.5 text-primary" />
          <span lang={selectedLang.code}>{selectedLang.native}</span>
        </button>
      </header>

      {/* Desktop: side bar */}
      <aside className="glass-strong z-20 m-4 mr-0 hidden w-64 shrink-0 flex-col gap-6 rounded-4xl p-5 md:flex lg:w-72">
        {brand}
        <nav className="flex flex-col gap-1.5" aria-label="VaniRx">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => openTab(id)}
                aria-current={active ? "page" : undefined}
                className={`grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-bold transition-all ${
                  active
                    ? "bg-brand-gradient text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground"
                }`}
              >
                <Icon className="size-5 shrink-0" />
                <span className="truncate">{t(label)}</span>
                {id === "cabinet" && savedMeds.length > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      active ? "bg-card/25" : "bg-primary-soft text-accent-foreground"
                    }`}
                  >
                    {savedMeds.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => setShowLanguages(true)}
          aria-label={languageButtonLabel}
          className="mt-auto grid min-h-12 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-card/80 px-3.5 text-left text-sm font-bold text-foreground transition-colors hover:border-primary/50"
        >
          <Globe className="size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block truncate" lang={selectedLang.code}>
              {selectedLang.native}
            </span>
            <span className="block truncate text-xs font-medium text-muted-foreground">
              {t("lang.change")}
            </span>
          </span>
        </button>
      </aside>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable]">
        <div className="mx-auto w-full max-w-xl px-4 py-4 md:max-w-4xl md:px-6 md:py-6 lg:px-8">
          {activeTab === "scan" && (
            <ScanTab
              t={t}
              imagePreview={imagePreview}
              questionText={questionText}
              isListening={isListening}
              isAnalyzing={isAnalyzing}
              voiceError={voiceError ? t(voiceError) : ""}
              analysisError={analysisError ? t(analysisError) : ""}
              onPickFile={handlePickFile}
              onRemovePhoto={() => setImagePreview(null)}
              onSelectSample={(image, prompt) => {
                setAnalysisError(null);
                setImagePreview(image);
                setQuestionText(prompt);
              }}
              onQuestionChange={setQuestionText}
              onToggleMic={toggleMicrophone}
              onAnalyze={() => void handleAnalyze()}
              onReset={clearInputs}
            />
          )}
          {activeTab === "result" && (
            <GuideTab
              t={t}
              guide={resultData}
              voiceLanguage={guideLanguage}
              isSaved={isSaved}
              isTranslating={translationKey !== null && translatingKey === translationKey}
              translateFailed={translationKey !== null && failedTranslationKey === translationKey}
              targetLanguageName={selectedLang.native}
              narration={narration}
              onToggleSave={toggleSave}
              onRetryTranslate={() => setFailedTranslationKey(null)}
              onGoToScan={() => openTab("scan")}
            />
          )}
          {activeTab === "cabinet" && (
            <CabinetTab
              t={t}
              languageCode={selectedLang.code}
              savedMeds={savedMeds}
              notice={storageFull ? t("cabinet.storageFull") : ""}
              checkResult={
                cabinetCheck === null
                  ? null
                  : cabinetCheck === "failed"
                    ? t("cabinet.checkFailed")
                    : cabinetCheck.text
              }
              isChecking={cabinetMutation.isPending}
              narration={narration}
              onCheck={() => void handleCabinetCheck()}
              onOpen={(guide) => {
                stopNarration();
                setResultData(guide);
                setActiveTab("result");
              }}
              onDelete={(id) => persistCabinet(savedMeds.filter((m) => m.id !== id))}
            />
          )}
        </div>
      </main>

      {/* Phone: bottom bar */}
      <nav
        aria-label="VaniRx"
        className="glass-strong z-20 grid shrink-0 grid-cols-3 gap-1 rounded-t-3xl border-x-0 border-b-0 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => openTab(id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs font-bold transition-colors ${
                active ? "bg-primary-soft text-accent-foreground" : "text-muted-foreground"
              }`}
            >
              <span className="relative">
                <Icon className={`size-5.5 ${active ? "text-primary" : ""}`} />
                {id === "cabinet" && savedMeds.length > 0 && (
                  <span className="absolute -right-3 -top-1.5 flex min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-extrabold leading-4.5 text-primary-foreground">
                    {savedMeds.length}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{t(label)}</span>
            </button>
          );
        })}
      </nav>

      {showLanguages && (
        <LanguageSheet
          t={t}
          selected={selectedLang}
          onSelect={selectLanguage}
          onClose={() => setShowLanguages(false)}
        />
      )}
    </div>
  );
}

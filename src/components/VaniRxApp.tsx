import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Camera,
  Upload,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  ShieldAlert,
  AlertTriangle,
  Info,
  CheckCircle2,
  Pill,
  Sun,
  Sunset,
  Moon,
  Utensils,
  Clock,
  Globe,
  Bookmark,
  BookmarkCheck,
  Trash2,
  ChevronRight,
  Sparkles,
  FileText,
  X,
  HeartPulse,
  Stethoscope,
  RefreshCw,
  FolderHeart,
  Home,
} from "lucide-react";
import { z } from "zod";
import { checkCabinet, explainMedication } from "@/lib/vanirx.functions";
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  guideSchema,
  isDoseActive,
  type AiFailure,
  type Guide,
  type Language,
} from "@/lib/vanirx";
import { prepareImage } from "@/lib/vanirx-image";
import { SAMPLE_PRESETS } from "@/lib/vanirx-samples";
import { getSpeechRecognition, type SpeechRecognitionLike } from "@/lib/speech-recognition";

const CABINET_STORAGE_KEY = "vanirx_cabinet_v1";
const SPEECH_RATES = [0.85, 1.0, 1.25] as const;

type Tab = "scan" | "result" | "cabinet";
type SamplePreset = (typeof SAMPLE_PRESETS)[number];

const FAILURE_MESSAGES: Record<AiFailure, string> = {
  credits: "The medicine guide is unavailable right now. Please try again later.",
  busy: "Too many people are asking right now. Please wait a moment and try again.",
  failed:
    "We had trouble reading that input. Please check your connection, ensure the photo is clear, and try again.",
};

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
  // Navigation & Language
  const [activeTab, setActiveTab] = useState<Tab>("scan");
  const [selectedLang, setSelectedLang] = useState<Language>(DEFAULT_LANGUAGE);
  const [showLangDrawer, setShowLangDrawer] = useState(false);

  // Input States
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceErrorMsg, setVoiceErrorMsg] = useState("");

  // Analysis & Result States
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [resultData, setResultData] = useState<Guide | null>(null);

  // Medication Cabinet (kept on this device)
  const [savedMeds, setSavedMeds] = useState<Guide[]>([]);
  const [cabinetCheckResult, setCabinetCheckResult] = useState<string | null>(null);
  const [cabinetNotice, setCabinetNotice] = useState("");

  // Voice Narration (TTS) States
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [activeNarrationSection, setActiveNarrationSection] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // AI calls run on the server
  const explain = useServerFn(explainMedication);
  const explainMutation = useMutation({ mutationFn: explain });
  const runCabinetCheck = useServerFn(checkCabinet);
  const cabinetMutation = useMutation({ mutationFn: runCabinetCheck });
  const isCheckingCabinet = cabinetMutation.isPending;

  // Load saved medications on mount
  useEffect(() => {
    setSavedMeds(readCabinet());
  }, []);

  // Load browser SpeechSynthesis voices
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  // Initialize SpeechRecognition
  useEffect(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }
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
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceErrorMsg("Microphone permission denied. Please type your question below.");
      } else {
        setVoiceErrorMsg("Voice input paused. You can tap mic again or type your question.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
      recognitionRef.current = null;
    };
  }, []);

  // ==========================================================================
  // HANDLERS: TEXT-TO-SPEECH NARRATION
  // ==========================================================================

  const stopNarration = () => {
    utteranceRef.current = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveNarrationSection(null);
  };

  const speakText = (textToSpeak: string, sectionId = "full", rate = speechRate) => {
    if (!("speechSynthesis" in window) || !textToSpeak) return;

    window.speechSynthesis.cancel();
    setIsPaused(false);

    // A guide is read in the language it was written in; everything else in the chosen language.
    const langCode =
      sectionId === "cabinet-check"
        ? selectedLang.code
        : (resultData?.languageCode ?? selectedLang.code);

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = langCode;
    utterance.rate = rate;

    // Try to pick a matching native voice if available
    const langPrefix = langCode.split("-")[0] ?? langCode;
    const matchedVoice =
      availableVoices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ??
      availableVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    // Only the newest narration may change the player state: a cancelled one
    // reports its end after the next has already started.
    const finish = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setIsSpeaking(false);
      setIsPaused(false);
      setActiveNarrationSection(null);
    };

    utterance.onstart = () => {
      if (utteranceRef.current !== utterance) return;
      setIsSpeaking(true);
      setIsPaused(false);
      setActiveNarrationSection(sectionId);
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const togglePlayPauseFull = () => {
    if (!resultData?.voiceSummaryScript) return;
    if (!("speechSynthesis" in window)) return;

    if (isSpeaking && !isPaused && activeNarrationSection === "full") {
      window.speechSynthesis.pause();
      setIsPaused(true);
    } else if (isSpeaking && isPaused && activeNarrationSection === "full") {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      speakText(resultData.voiceSummaryScript, "full");
    }
  };

  const cycleSpeechRate = () => {
    const currentIdx = SPEECH_RATES.findIndex((r) => r === speechRate);
    const newRate = SPEECH_RATES[(currentIdx + 1) % SPEECH_RATES.length] ?? 1.0;
    setSpeechRate(newRate);
    if (isSpeaking) {
      const currentSection = activeNarrationSection;
      stopNarration();
      if (currentSection === "full" && resultData?.voiceSummaryScript) {
        speakText(resultData.voiceSummaryScript, "full", newRate);
      }
    }
  };

  // Update SpeechRecognition language whenever the chosen language changes
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = selectedLang.code;
    }
    utteranceRef.current = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveNarrationSection(null);
  }, [selectedLang]);

  // ==========================================================================
  // HANDLERS: VOICE INPUT
  // ==========================================================================

  const toggleMicrophone = () => {
    setVoiceErrorMsg("");
    const recognition = recognitionRef.current;
    if (!speechSupported || !recognition) {
      setVoiceErrorMsg("Voice recognition is unavailable in this browser. Please type below.");
      return;
    }

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      stopNarration();
      try {
        recognition.lang = selectedLang.code;
        recognition.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
        setVoiceErrorMsg("Could not start microphone. Please type your question.");
      }
    }
  };

  // ==========================================================================
  // HANDLERS: IMAGE UPLOAD & PRESETS
  // ==========================================================================

  const resetFileInputs = () => {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalysisError("");
    if (!file.type.startsWith("image/")) {
      setAnalysisError("That file is not a picture. Please choose a photo of the medicine or prescription.");
      resetFileInputs();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImagePreview(reader.result);
      // Lets the same photo be picked again after it is removed.
      resetFileInputs();
    };
    reader.onerror = () => {
      setAnalysisError("We could not open that photo. Please try another one.");
      resetFileInputs();
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPreset = (preset: SamplePreset) => {
    setAnalysisError("");
    setImagePreview(preset.image);
    setQuestionText(preset.prompt);
  };

  const clearInputs = () => {
    setImagePreview(null);
    setQuestionText("");
    setAnalysisError("");
    resetFileInputs();
  };

  // ==========================================================================
  // HANDLERS: AI ANALYSIS
  // ==========================================================================

  const handleAnalyze = async () => {
    const question = questionText.trim();
    if (!imagePreview && !question) {
      setAnalysisError("Please snap/upload a medicine photo or ask a question first.");
      return;
    }

    stopNarration();
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    setIsAnalyzing(true);
    setAnalysisError("");

    try {
      let prepared: { scan: string; thumbnail: string } | null = null;
      if (imagePreview) {
        try {
          prepared = await prepareImage(imagePreview);
        } catch {
          setAnalysisError("We could not open that photo. Please try another one.");
          return;
        }
      }

      const response = await explainMutation.mutateAsync({
        data: {
          languageCode: selectedLang.code,
          question: question.slice(0, 2000),
          imageDataUrl: prepared?.scan ?? null,
        },
      });

      if (!response.ok) {
        setAnalysisError(FAILURE_MESSAGES[response.reason]);
        return;
      }

      const guide: Guide = {
        ...response.analysis,
        id: Date.now().toString(),
        timestamp: new Date().toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        languageLabel: selectedLang.native,
        languageCode: selectedLang.code,
        thumbnail: prepared?.thumbnail ?? null,
      };

      setResultData(guide);
      setActiveTab("result");
    } catch {
      setAnalysisError(FAILURE_MESSAGES.failed);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ==========================================================================
  // HANDLERS: MEDICATION CABINET & INTERACTION CHECK
  // ==========================================================================

  const persistCabinet = (updated: Guide[]) => {
    setSavedMeds(updated);
    setCabinetCheckResult(null);
    setCabinetNotice(
      writeCabinet(updated)
        ? ""
        : "This device is out of storage space, so the cabinet may not be kept after you close the app.",
    );
  };

  const toggleSaveToCabinet = (item: Guide | null) => {
    if (!item) return;
    const exists = savedMeds.some((m) => m.id === item.id);
    persistCabinet(exists ? savedMeds.filter((m) => m.id !== item.id) : [item, ...savedMeds]);
  };

  const deleteFromCabinet = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    persistCabinet(savedMeds.filter((m) => m.id !== id));
  };

  const handleCheckCabinetInteractions = async () => {
    if (savedMeds.length < 2 || isCheckingCabinet) return;
    setCabinetCheckResult(null);

    const medicines = savedMeds
      .flatMap((entry) =>
        entry.medicines.length > 0
          ? entry.medicines.map((m) => `${m.name} (${m.genericComposition})`)
          : [entry.title],
      )
      .map((name) => name.trim().slice(0, 300))
      .filter((name) => name.length > 0)
      .slice(0, 60);

    try {
      const response = await cabinetMutation.mutateAsync({
        data: { languageCode: selectedLang.code, medicines },
      });
      setCabinetCheckResult(
        response.ok
          ? response.text
          : "Unable to run interaction check right now. Please try again shortly.",
      );
    } catch {
      setCabinetCheckResult("Unable to run interaction check right now. Please try again shortly.");
    }
  };

  const isCurrentSaved = resultData !== null && savedMeds.some((m) => m.id === resultData.id);

  // ==========================================================================
  // RENDER HELPERS
  // ==========================================================================

  const getRiskBadgeStyle = (risk: string) => {
    const r = risk.toLowerCase();
    if (r.includes("high")) {
      return "bg-rose-100 text-rose-800 border-rose-300";
    }
    if (r.includes("mod")) {
      return "bg-amber-100 text-amber-800 border-amber-300";
    }
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  };

  // ==========================================================================
  // UI RENDER
  // ==========================================================================

  return (
    <div className="min-h-screen w-full bg-slate-200/80 flex justify-center items-start sm:py-6 font-sans text-slate-900 antialiased selection:bg-teal-200">
      {/* Mobile-First Centered App Container */}
      <div className="w-full max-w-md min-h-screen sm:min-h-[820px] sm:max-h-[900px] bg-slate-50 sm:rounded-[2.25rem] sm:shadow-2xl sm:border-[6px] sm:border-slate-800 flex flex-col overflow-hidden relative">
        
        {/* ================================================================== */}
        {/* TOP HEADER BAR                                                     */}
        {/* ================================================================== */}
        <header className="bg-linear-to-r from-teal-700 via-teal-600 to-emerald-600 text-white px-4 pt-4 pb-3.5 shadow-md z-20 shrink-0">
          <div className="flex items-center justify-between gap-2">
            {/* Brand Identity */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shadow-inner">
                <HeartPulse className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-xl font-extrabold tracking-tight leading-none">VaniRx</h1>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-1.5 py-0.5 rounded-md">
                    MediClear
                  </span>
                </div>
                <p className="text-xs text-teal-100 font-medium mt-0.5">
                  Voice &amp; Vision Medicine Guide
                </p>
              </div>
            </div>

            {/* Native Language Switcher Button */}
            <button
              onClick={() => setShowLangDrawer(true)}
              aria-label="Select Language"
              className="flex items-center gap-1.5 bg-white text-teal-800 hover:bg-teal-50 active:scale-95 transition-all px-3 py-2 rounded-xl font-bold text-sm shadow-sm cursor-pointer"
            >
              <Globe className="w-4 h-4 text-teal-600 shrink-0" />
              <span>{selectedLang.native}</span>
            </button>
          </div>
        </header>

        {/* ================================================================== */}
        {/* LANGUAGE SELECTION MODAL / DRAWER                                  */}
        {/* ================================================================== */}
        {showLangDrawer && (
          <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fadeIn">
            <div className="bg-white w-full rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[85%] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Choose Your Language</h2>
                  <p className="text-xs text-slate-500">AI explanation &amp; voice will adapt automatically</p>
                </div>
                <button
                  onClick={() => setShowLangDrawer(false)}
                  aria-label="Close language list"
                  className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4 overflow-y-auto pr-1">
                {LANGUAGES.map((lang) => {
                  const active = lang.code === selectedLang.code;
                  return (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setSelectedLang(lang);
                        setShowLangDrawer(false);
                      }}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        active
                          ? 'border-teal-600 bg-teal-50/80 text-teal-900 shadow-xs'
                          : 'border-slate-200 hover:border-teal-300 text-slate-800 bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-base font-extrabold">{lang.native}</div>
                        <div className="text-xs text-slate-500 font-medium">{lang.label}</div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* MAIN SCROLLABLE CONTENT AREA                                       */}
        {/* ================================================================== */}
        <main className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-24">
          
          {/* ---------------------------------------------------------------- */}
          {/* TAB 1: MULTIMODAL INPUT HUB (SCAN / SPEAK / SAMPLE)              */}
          {/* ---------------------------------------------------------------- */}
          {activeTab === 'scan' && (
            <div className="space-y-4">
              {/* Friendly Helper Banner */}
              <div className="bg-teal-50 border border-teal-200/80 rounded-2xl p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-teal-950">
                    Understand Any Medicine in {selectedLang.native}
                  </h2>
                  <p className="text-xs text-teal-800/90 leading-relaxed mt-0.5">
                    Snap a medicine strip, handwritten prescription, or speak your question to hear dosage &amp; safety tips.
                  </p>
                </div>
              </div>

              {/* Camera & Upload Card */}
              <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    1. Medicine Strip or Prescription
                  </span>
                  {imagePreview && (
                    <button
                      onClick={() => {
                        setImagePreview(null);
                        resetFileInputs();
                      }}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Remove Photo
                    </button>
                  )}
                </div>

                {/* Hidden File Inputs */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageFile}
                  className="hidden"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFile}
                  className="hidden"
                />

                {!imagePreview ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl bg-linear-to-br from-teal-600 to-emerald-600 text-white shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                        <Camera className="w-6 h-6 text-white" />
                      </div>
                      <span className="font-bold text-sm">Snap Photo</span>
                      <span className="text-[11px] text-teal-100">Use Camera</span>
                    </button>

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 border-2 border-dashed border-slate-300 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-white shadow-xs flex items-center justify-center">
                        <Upload className="w-6 h-6 text-teal-700" />
                      </div>
                      <span className="font-bold text-sm">Upload Image</span>
                      <span className="text-[11px] text-slate-500">Gallery / Rx</span>
                    </button>
                  </div>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden border-2 border-teal-500 bg-slate-100">
                    <img
                      src={imagePreview}
                      alt="Selected prescription or medicine"
                      className="w-full h-44 object-contain bg-white"
                    />
                    <div className="bg-teal-700 text-white text-xs font-semibold px-3 py-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" /> Ready for AI Scan
                      </span>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="underline text-teal-100 hover:text-white"
                      >
                        Change
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Sample Prescriptions for Instant Testing */}
                <div className="pt-1">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Or try a sample prescription:
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {SAMPLE_PRESETS.map((sample) => (
                      <button
                        key={sample.id}
                        onClick={() => handleSelectPreset(sample)}
                        className="shrink-0 text-left px-3 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 transition-all max-w-[185px]"
                      >
                        <div className="text-xs font-bold text-slate-800 truncate">{sample.title}</div>
                        <div className="text-[10px] text-slate-500 truncate">{sample.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voice & Text Question Hub */}
              <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    2. Ask a Question ({selectedLang.native})
                  </span>
                  {questionText && (
                    <button
                      onClick={() => setQuestionText('')}
                      className="text-xs font-bold text-slate-400 hover:text-slate-600"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Big Accessible Mic Button */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={toggleMicrophone}
                    aria-label={isListening ? 'Stop listening' : 'Speak your question'}
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-all shadow-md cursor-pointer ${
                      isListening
                        ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-200'
                        : 'bg-teal-50 text-teal-700 border-2 border-teal-200 hover:bg-teal-100'
                    }`}
                  >
                    {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                  </button>

                  <div className="flex-1">
                    {isListening ? (
                      <div className="bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2 text-rose-700 font-bold text-xs">
                          <span className="flex gap-1 items-end h-3">
                            <span className="w-1 bg-rose-600 h-2 animate-bounce" />
                            <span className="w-1 bg-rose-600 h-3 animate-bounce [animation-delay:150ms]" />
                            <span className="w-1 bg-rose-600 h-1.5 animate-bounce [animation-delay:300ms]" />
                          </span>
                          Listening in {selectedLang.native}... Tap mic to stop
                        </div>
                        <p className="text-xs text-slate-700 mt-1 italic">
                          {questionText || 'Speak clearly about dosage, timing, or side effects...'}
                        </p>
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder={`Tap mic to speak or type in ${selectedLang.native}... (e.g. "Can I take this before breakfast?")`}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 p-3 text-sm text-slate-800 placeholder:text-slate-400 resize-none outline-hidden"
                      />
                    )}
                  </div>
                </div>

                {voiceErrorMsg && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    {voiceErrorMsg}
                  </p>
                )}
              </div>

              {/* Error Banner */}
              {analysisError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-3.5 text-xs font-semibold flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{analysisError}</span>
                </div>
              )}

              {/* Primary Explain CTA Button */}
              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing || (!imagePreview && !questionText.trim())}
                className={`w-full py-4 px-5 rounded-2xl font-extrabold text-base flex items-center justify-center gap-2.5 shadow-lg transition-all ${
                  isAnalyzing || (!imagePreview && !questionText.trim())
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-linear-to-r from-teal-600 to-emerald-600 text-white hover:brightness-105 active:scale-[0.99] cursor-pointer'
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>Analyzing in {selectedLang.native}...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Explain Medicine Clearly</span>
                  </>
                )}
              </button>

              {(imagePreview || questionText) && !isAnalyzing && (
                <button
                  onClick={clearInputs}
                  className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600"
                >
                  Reset All Inputs
                </button>
              )}
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* TAB 2: STRUCTURED & VOICE-NARRATED BREAKDOWN                     */}
          {/* ---------------------------------------------------------------- */}
          {activeTab === 'result' && (
            <div className="space-y-4">
              {!resultData ? (
                <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
                    <FileText className="w-7 h-7" />
                  </div>
                  <h3 className="font-extrabold text-slate-800">No Active Breakdown Yet</h3>
                  <p className="text-xs text-slate-500">
                    Scan a medicine strip or ask a question first to get your voice-narrated guide.
                  </p>
                  <button
                    onClick={() => setActiveTab('scan')}
                    className="mt-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-bold"
                  >
                    Go to Scanner
                  </button>
                </div>
              ) : (
                <>
                  {/* Sticky-style Voice Narration Player Card */}
                  <div className="bg-linear-to-br from-slate-900 via-slate-800 to-teal-950 text-white rounded-3xl p-4 shadow-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-teal-500/20 border border-teal-400/30 text-teal-300 text-[11px] font-bold">
                          {resultData.languageLabel} Audio Guide
                        </span>
                      </div>

                      {/* Save to Cabinet Button */}
                      <button
                        onClick={() => toggleSaveToCabinet(resultData)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          isCurrentSaved
                            ? 'bg-emerald-500 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        {isCurrentSaved ? (
                          <>
                            <BookmarkCheck className="w-4 h-4" /> Saved
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-4 h-4" /> Save
                          </>
                        )}
                      </button>
                    </div>

                    <div>
                      <h2 className="text-lg font-extrabold leading-snug">{resultData.title}</h2>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {resultData.directAnswer}
                      </p>
                    </div>

                    {/* Audio Player Controls */}
                    <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-2.5 flex items-center justify-between gap-2 border border-white/10">
                      <button
                        onClick={togglePlayPauseFull}
                        className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                      >
                        {isSpeaking && !isPaused && activeNarrationSection === 'full' ? (
                          <>
                            <Pause className="w-4 h-4 fill-current" /> Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current" /> Listen Full Summary
                          </>
                        )}
                      </button>

                      {/* Animated Equalizer Bars */}
                      <div className="flex items-center gap-1 h-5 px-2">
                        {[1, 2, 3, 4, 5].map((bar) => (
                          <span
                            key={bar}
                            className={`w-1 rounded-full bg-teal-300 transition-all duration-300 ${
                              isSpeaking && !isPaused
                                ? bar % 2 === 0
                                  ? 'h-5 animate-pulse'
                                  : 'h-3 animate-bounce'
                                : 'h-1.5 opacity-40'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => speakText(resultData.voiceSummaryScript, 'full')}
                          title="Replay"
                          aria-label="Replay"
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={cycleSpeechRate}
                          title="Playback Speed"
                          aria-label="Playback speed"
                          className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-teal-200"
                        >
                          {speechRate}x
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Section 1: Medicines & Visual Dosage Schedule */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Pill className="w-4 h-4 text-teal-600" /> Dosage Schedule
                      </h3>
                    </div>

                    {resultData.medicines?.map((med, idx) => {
                      const sectionKey = `med-${idx}`;
                      const medNarration = `${med.name}. ${med.plainPurpose}. Morning: ${med.morningDose}. Afternoon: ${med.afternoonDose}. Night: ${med.nightDose}. ${med.foodInstruction}. Duration: ${med.duration}.`;

                      return (
                        <div
                          key={idx}
                          className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-base font-extrabold text-slate-900">{med.name}</h4>
                              <p className="text-xs font-medium text-teal-700">{med.genericComposition}</p>
                            </div>
                            <button
                              onClick={() =>
                                activeNarrationSection === sectionKey && isSpeaking
                                  ? stopNarration()
                                  : speakText(medNarration, sectionKey)
                              }
                              className={`p-2.5 rounded-xl border transition-all shrink-0 ${
                                activeNarrationSection === sectionKey && isSpeaking
                                  ? 'bg-teal-600 text-white border-teal-600'
                                  : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
                              }`}
                              aria-label={`Listen to ${med.name}`}
                            >
                              {activeNarrationSection === sectionKey && isSpeaking ? (
                                <VolumeX className="w-4 h-4" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl leading-relaxed">
                            {med.plainPurpose}
                          </p>

                          {/* Morning / Afternoon / Night Visual Grid */}
                          <div className="grid grid-cols-3 gap-2">
                            {/* Morning */}
                            <div
                              className={`p-2.5 rounded-2xl border text-center ${
                                isDoseActive(med.morningDose)
                                  ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                                  : 'bg-slate-50 border-slate-200/70 text-slate-400'
                              }`}
                            >
                              <Sun
                                className={`w-5 h-5 mx-auto mb-1 ${
                                  isDoseActive(med.morningDose) ? 'text-amber-500' : 'text-slate-300'
                                }`}
                              />
                              <div className="text-[10px] font-bold uppercase">Morning</div>
                              <div className="text-xs font-extrabold mt-0.5">{med.morningDose}</div>
                            </div>

                            {/* Afternoon */}
                            <div
                              className={`p-2.5 rounded-2xl border text-center ${
                                isDoseActive(med.afternoonDose)
                                  ? 'bg-orange-50/90 border-orange-300 text-orange-950'
                                  : 'bg-slate-50 border-slate-200/70 text-slate-400'
                              }`}
                            >
                              <Sunset
                                className={`w-5 h-5 mx-auto mb-1 ${
                                  isDoseActive(med.afternoonDose) ? 'text-orange-500' : 'text-slate-300'
                                }`}
                              />
                              <div className="text-[10px] font-bold uppercase">Afternoon</div>
                              <div className="text-xs font-extrabold mt-0.5">{med.afternoonDose}</div>
                            </div>

                            {/* Night */}
                            <div
                              className={`p-2.5 rounded-2xl border text-center ${
                                isDoseActive(med.nightDose)
                                  ? 'bg-indigo-50/90 border-indigo-300 text-indigo-950'
                                  : 'bg-slate-50 border-slate-200/70 text-slate-400'
                              }`}
                            >
                              <Moon
                                className={`w-5 h-5 mx-auto mb-1 ${
                                  isDoseActive(med.nightDose) ? 'text-indigo-500' : 'text-slate-300'
                                }`}
                              />
                              <div className="text-[10px] font-bold uppercase">Night</div>
                              <div className="text-xs font-extrabold mt-0.5">{med.nightDose}</div>
                            </div>
                          </div>

                          {/* Food & Duration Pills */}
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                              <Utensils className="w-3.5 h-3.5 text-emerald-600" />
                              {med.foodInstruction}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                              <Clock className="w-3.5 h-3.5 text-slate-500" />
                              {med.duration}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Section 2: Drug & Food Interactions */}
                  {resultData.interactions && resultData.interactions.length > 0 && (
                    <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-rose-600" /> Drug &amp; Food Interactions
                        </h3>
                        <button
                          onClick={() => {
                            const txt = resultData.interactions
                              .map((i) => `${i.interactingAgent}, ${i.riskLevel} risk: ${i.explanation}`)
                              .join('. ');
                            activeNarrationSection === 'interactions' && isSpeaking
                              ? stopNarration()
                              : speakText(txt, 'interactions');
                          }}
                          className="text-xs font-bold text-teal-700 flex items-center gap-1 bg-teal-50 px-2.5 py-1 rounded-lg"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> Listen
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {resultData.interactions.map((inter, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-sm text-slate-900">
                                {inter.interactingAgent}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${getRiskBadgeStyle(
                                  inter.riskLevel
                                )}`}
                              >
                                {inter.riskLevel} Risk
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{inter.explanation}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Section 3: Side Effects */}
                  {resultData.sideEffects && (
                    <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-500" /> Side Effects to Watch
                        </h3>
                        <button
                          onClick={() => {
                            const txt = `Common side effects: ${(resultData.sideEffects.common || []).join(
                              ', '
                            )}. Seek medical help immediately if you notice: ${(
                              resultData.sideEffects.seekDoctorImmediately || []
                            ).join(', ')}.`;
                            activeNarrationSection === 'sideeffects' && isSpeaking
                              ? stopNarration()
                              : speakText(txt, 'sideeffects');
                          }}
                          className="text-xs font-bold text-teal-700 flex items-center gap-1 bg-teal-50 px-2.5 py-1 rounded-lg"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> Listen
                        </button>
                      </div>

                      {resultData.sideEffects.common?.length > 0 && (
                        <div>
                          <div className="text-xs font-bold text-slate-700 mb-1.5">Common &amp; Mild:</div>
                          <div className="flex flex-wrap gap-1.5">
                            {resultData.sideEffects.common.map((se, i) => (
                              <span
                                key={i}
                                className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-medium"
                              >
                                {se}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {resultData.sideEffects.seekDoctorImmediately?.length > 0 && (
                        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3">
                          <div className="text-xs font-extrabold text-rose-800 mb-1">
                            Contact Doctor Immediately If:
                          </div>
                          <ul className="list-disc list-inside text-xs text-rose-900 space-y-1">
                            {resultData.sideEffects.seekDoctorImmediately.map((urgent, i) => (
                              <li key={i}>{urgent}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 4: Caregiver Safety Tips & Medical Disclaimer */}
                  <div className="bg-teal-900 text-teal-50 rounded-3xl p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-300">
                      <Info className="w-4 h-4" /> Caregiver Safety Tips
                    </div>
                    <ul className="space-y-1.5 text-xs leading-relaxed">
                      {resultData.caregiverTips?.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-emerald-400 font-bold">•</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-teal-800 text-[11px] text-teal-200/80 italic">
                      {resultData.disclaimer}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* TAB 3: MEDICATION CABINET / SAVED HISTORY                        */}
          {/* ---------------------------------------------------------------- */}
          {activeTab === 'cabinet' && (
            <div className="space-y-4">
              <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/90 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">My Medicine Cabinet</h2>
                  <p className="text-xs text-slate-500">
                    Saved scans for quick re-listening &amp; cross-checks
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-extrabold">
                  {savedMeds.length} Saved
                </span>
              </div>

              {cabinetNotice && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {cabinetNotice}
                </p>
              )}

              {/* Cross-Medication Interaction Checker */}
              {savedMeds.length >= 2 && (
                <div className="bg-linear-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-3xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-amber-950">
                        Cabinet Interaction Check
                      </h3>
                      <p className="text-xs text-amber-800">
                        Check if your {savedMeds.length} saved prescriptions interact together
                      </p>
                    </div>
                    <button
                      onClick={handleCheckCabinetInteractions}
                      disabled={isCheckingCabinet}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 disabled:cursor-wait text-white text-xs font-extrabold shrink-0 transition-all cursor-pointer"
                    >
                      {isCheckingCabinet ? 'Checking...' : 'Check Now'}
                    </button>
                  </div>

                  {cabinetCheckResult && (
                    <div className="bg-white/90 rounded-2xl p-3 text-xs text-slate-800 leading-relaxed border border-amber-200/80 space-y-2">
                      <p className="whitespace-pre-line">{cabinetCheckResult}</p>
                      <button
                        onClick={() => speakText(cabinetCheckResult, 'cabinet-check')}
                        className="inline-flex items-center gap-1 text-teal-700 font-bold"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Read Aloud
                      </button>
                    </div>
                  )}
                </div>
              )}

              {savedMeds.length === 0 ? (
                <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <FolderHeart className="w-7 h-7" />
                  </div>
                  <h3 className="font-extrabold text-slate-800">Cabinet is Empty</h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    After scanning a medicine strip or prescription, tap "Save" to keep it here for offline access and voice playback.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {savedMeds.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        stopNarration();
                        setResultData(item);
                        setActiveTab('result');
                      }}
                      className="bg-white rounded-3xl p-3.5 shadow-xs border border-slate-200/90 hover:border-teal-400 transition-all flex items-center gap-3 cursor-pointer"
                    >
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0 bg-slate-50"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                          <Pill className="w-7 h-7" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                            {item.languageLabel}
                          </span>
                          <span className="text-[10px] text-slate-400">{item.timestamp}</span>
                        </div>
                        <h4 className="font-extrabold text-sm text-slate-900 truncate mt-1">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-500 truncate">
                          {item.medicines?.map((m) => m.name).join(', ') || item.directAnswer}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => deleteFromCabinet(item.id, e)}
                          aria-label="Delete saved medicine"
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        {/* ================================================================== */}
        {/* BOTTOM MOBILE NAVIGATION BAR                                       */}
        {/* ================================================================== */}
        <nav className="bg-white border-t border-slate-200 px-3 py-2 flex items-center justify-around shrink-0 z-20">
          <button
            onClick={() => setActiveTab('scan')}
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all cursor-pointer ${
              activeTab === 'scan'
                ? 'bg-teal-50 text-teal-700 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" />
            <span className="text-[11px]">Scan &amp; Ask</span>
          </button>

          <button
            onClick={() => setActiveTab('result')}
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all relative cursor-pointer ${
              activeTab === 'result'
                ? 'bg-teal-50 text-teal-700 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <FileText className="w-5 h-5 mb-0.5" />
            <span className="text-[11px]">Guide</span>
            {resultData && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-3.5" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('cabinet')}
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all relative cursor-pointer ${
              activeTab === 'cabinet'
                ? 'bg-teal-50 text-teal-700 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <FolderHeart className="w-5 h-5 mb-0.5" />
            <span className="text-[11px]">Cabinet</span>
            {savedMeds.length > 0 && (
              <span className="ml-1 px-1.5 py-px rounded-full bg-teal-600 text-white text-[9px] font-extrabold absolute top-1 right-2">
                {savedMeds.length}
              </span>
            )}
          </button>
        </nav>
      </div>
    </div>
  );
}

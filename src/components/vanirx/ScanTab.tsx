import { useRef, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Mic,
  MicOff,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { MessageKey, Translate } from "@/lib/i18n";
import { SAMPLE_PRESETS } from "@/lib/vanirx-samples";

const SAMPLES: { id: string; title: MessageKey; subtitle: MessageKey; prompt: MessageKey }[] = [
  {
    id: "augmentin",
    title: "sample.augmentin.title",
    subtitle: "sample.augmentin.subtitle",
    prompt: "sample.augmentin.prompt",
  },
  {
    id: "cardiac",
    title: "sample.cardiac.title",
    subtitle: "sample.cardiac.subtitle",
    prompt: "sample.cardiac.prompt",
  },
  {
    id: "pediatric",
    title: "sample.pediatric.title",
    subtitle: "sample.pediatric.subtitle",
    prompt: "sample.pediatric.prompt",
  },
];

interface Props {
  t: Translate;
  imagePreview: string | null;
  questionText: string;
  isListening: boolean;
  isAnalyzing: boolean;
  voiceError: string;
  analysisError: string;
  onPickFile: (file: File) => void;
  onRemovePhoto: () => void;
  onSelectSample: (image: string, prompt: string) => void;
  onQuestionChange: (value: string) => void;
  onToggleMic: () => void;
  onAnalyze: () => void;
  onReset: () => void;
}

export function ScanTab({
  t,
  imagePreview,
  questionText,
  isListening,
  isAnalyzing,
  voiceError,
  analysisError,
  onPickFile,
  onRemovePhoto,
  onSelectSample,
  onQuestionChange,
  onToggleMic,
  onAnalyze,
  onReset,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clearing the picker lets the same photo be chosen again after it is removed.
    e.target.value = "";
    if (file) onPickFile(file);
  };

  const canAnalyze = !isAnalyzing && (imagePreview !== null || questionText.trim().length > 0);

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="px-1 pt-1">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
          {t("scan.heroTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("scan.heroText")}</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Photo */}
        <section className="glass min-w-0 space-y-3.5 rounded-3xl p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h3 className="min-w-0 text-sm font-bold text-foreground">
              <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary-soft text-xs font-extrabold text-primary">
                1
              </span>
              {t("scan.photoTitle")}
            </h3>
            {imagePreview && (
              <button
                type="button"
                onClick={onRemovePhoto}
                className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-destructive hover:bg-destructive-soft"
              >
                <X className="size-3.5" /> {t("scan.removePhoto")}
              </button>
            )}
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFile}
            className="hidden"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />

          {!imagePreview ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="bg-brand-gradient flex flex-col items-center justify-center gap-2 rounded-2xl p-5 text-primary-foreground shadow-glow transition-transform active:scale-[0.98]"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-primary-foreground/20">
                  <Camera className="size-6" />
                </span>
                <span className="text-sm font-bold">{t("scan.snap")}</span>
                <span className="text-xs opacity-85">{t("scan.snapHint")}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/35 bg-card/60 p-5 text-foreground transition-transform hover:bg-card/90 active:scale-[0.98]"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Upload className="size-6" />
                </span>
                <span className="text-sm font-bold">{t("scan.upload")}</span>
                <span className="text-xs text-muted-foreground">{t("scan.uploadHint")}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-primary/40 bg-card">
              <img
                src={imagePreview}
                alt={t("scan.photoAlt")}
                className="h-44 w-full bg-card object-contain"
              />
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">
                <span className="flex min-w-0 items-center gap-1.5">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span className="truncate">{t("scan.photoReady")}</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 underline"
                >
                  {t("scan.changePhoto")}
                </button>
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              {t("scan.samplesTitle")}
            </p>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {SAMPLES.map((sample) => {
                const image = SAMPLE_PRESETS.find((p) => p.id === sample.id)?.image;
                if (!image) return null;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onSelectSample(image, t(sample.prompt))}
                    className="max-w-52 shrink-0 rounded-2xl border border-border bg-card/70 px-3.5 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-primary-soft"
                  >
                    <span className="block truncate text-sm font-bold text-foreground">
                      {t(sample.title)}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t(sample.subtitle)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          {/* Question */}
          <section className="glass space-y-3.5 rounded-3xl p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="min-w-0 text-sm font-bold text-foreground">
                <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary-soft text-xs font-extrabold text-primary">
                  2
                </span>
                {t("scan.questionTitle")}
              </h3>
              {questionText && (
                <button
                  type="button"
                  onClick={() => onQuestionChange("")}
                  className="shrink-0 rounded-full px-2 py-1 text-xs font-bold text-muted-foreground hover:bg-muted"
                >
                  {t("scan.clear")}
                </button>
              )}
            </div>

            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={onToggleMic}
                aria-label={isListening ? t("scan.micStop") : t("scan.micStart")}
                aria-pressed={isListening}
                className={`flex size-14 shrink-0 items-center justify-center rounded-2xl transition-all ${
                  isListening
                    ? "animate-pulse bg-destructive text-destructive-foreground ring-4 ring-destructive/25"
                    : "border border-primary/25 bg-primary-soft text-primary hover:bg-accent"
                }`}
              >
                {isListening ? <MicOff className="size-6" /> : <Mic className="size-6" />}
              </button>

              <div className="min-w-0 flex-1">
                {isListening ? (
                  <div
                    className="rounded-2xl border border-destructive/25 bg-destructive-soft px-3.5 py-3"
                    aria-live="polite"
                  >
                    <p className="text-xs font-bold text-destructive">{t("scan.listening")}</p>
                    <p className="mt-1 text-sm text-foreground">
                      {questionText || t("scan.listeningHint")}
                    </p>
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={questionText}
                    onChange={(e) => onQuestionChange(e.target.value)}
                    maxLength={2000}
                    aria-label={t("scan.questionTitle")}
                    placeholder={t("scan.questionPlaceholder")}
                    className="w-full resize-none rounded-2xl border border-border bg-card/70 p-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground/80 focus:border-primary focus:bg-card focus:ring-3 focus:ring-ring/25"
                  />
                )}
              </div>
            </div>

            {voiceError && (
              <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-medium text-warning-foreground">
                {voiceError}
              </p>
            )}
          </section>

          {analysisError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive-soft p-3.5 text-sm font-semibold text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{analysisError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze}
            className={`flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-4 text-base font-extrabold transition-all ${
              canAnalyze
                ? "bg-brand-gradient text-primary-foreground shadow-glow hover:brightness-105 active:scale-[0.99]"
                : isAnalyzing
                  ? "bg-brand-gradient cursor-wait text-primary-foreground opacity-80"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
            }`}
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="size-5 animate-spin" />
                <span>{t("scan.analyzing")}</span>
              </>
            ) : (
              <>
                <Sparkles className="size-5" />
                <span>{t("scan.explain")}</span>
              </>
            )}
          </button>

          {(imagePreview || questionText) && !isAnalyzing && (
            <button
              type="button"
              onClick={onReset}
              className="w-full py-2 text-sm font-bold text-muted-foreground hover:text-foreground"
            >
              {t("scan.reset")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

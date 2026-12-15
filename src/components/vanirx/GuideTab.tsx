import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Clock,
  FileText,
  Info,
  Moon,
  Pause,
  Pill,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sun,
  Sunset,
  Utensils,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import type { Narration } from "@/hooks/use-narration";
import type { MessageKey, Translate } from "@/lib/i18n";
import { isDoseActive, type Guide, type LanguageCode, type Medicine } from "@/lib/vanirx";

const FULL_ID = "full";

interface Props {
  t: Translate;
  guide: Guide | null;
  /** Language the guide's text is written in, used for the voice. */
  voiceLanguage: LanguageCode;
  isSaved: boolean;
  isTranslating: boolean;
  translateFailed: boolean;
  targetLanguageName: string;
  narration: Narration;
  onToggleSave: () => void;
  onRetryTranslate: () => void;
  onGoToScan: () => void;
}

function riskStyle(risk: string): { label: MessageKey; className: string } {
  const r = risk.toLowerCase();
  if (r.includes("high")) {
    return { label: "risk.high", className: "bg-destructive-soft text-destructive border-destructive/30" };
  }
  if (r.includes("mod")) {
    return { label: "risk.moderate", className: "bg-warning-soft text-warning-foreground border-warning/40" };
  }
  return { label: "risk.low", className: "bg-success-soft text-success-foreground border-success/35" };
}

const SLOTS: {
  key: "morningDose" | "afternoonDose" | "nightDose";
  label: MessageKey;
  icon: LucideIcon;
  active: string;
  iconActive: string;
}[] = [
  {
    key: "morningDose",
    label: "guide.morning",
    icon: Sun,
    active: "bg-morning-soft border-morning/45 text-morning-foreground",
    iconActive: "text-morning",
  },
  {
    key: "afternoonDose",
    label: "guide.afternoon",
    icon: Sunset,
    active: "bg-afternoon-soft border-afternoon/45 text-afternoon-foreground",
    iconActive: "text-afternoon",
  },
  {
    key: "nightDose",
    label: "guide.night",
    icon: Moon,
    active: "bg-night-soft border-night/40 text-night-foreground",
    iconActive: "text-night",
  },
];

function medicineNarration(med: Medicine, t: Translate): string {
  const doses = SLOTS.filter((slot) => isDoseActive(med[slot.key])).map(
    (slot) => `${t(slot.label)}: ${med[slot.key]}.`,
  );
  return [
    `${med.name}.`,
    med.plainPurpose,
    ...doses,
    `${med.foodInstruction}.`,
    `${t("guide.duration")}: ${med.duration}.`,
    med.howToTake,
  ]
    .filter(Boolean)
    .join(" ");
}

function ListenButton({
  id,
  text,
  t,
  narration,
  voiceLanguage,
}: {
  id: string;
  text: string;
  t: Translate;
  narration: Narration;
  voiceLanguage: LanguageCode;
}) {
  const active = narration.activeId === id && narration.status !== "idle";
  const loading = active && narration.status === "loading";
  return (
    <button
      type="button"
      onClick={() => (active ? narration.stop() : narration.toggle(id, text, voiceLanguage))}
      aria-pressed={active}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
        active ? "bg-primary text-primary-foreground" : "bg-primary-soft text-accent-foreground hover:bg-accent"
      }`}
    >
      {loading ? (
        <RefreshCw className="size-4 animate-spin" />
      ) : active ? (
        <VolumeX className="size-4" />
      ) : (
        <Volume2 className="size-4" />
      )}
      {active ? t("guide.stopSection") : t("guide.listenSection")}
    </button>
  );
}

function MedicineCard({
  med,
  index,
  t,
  narration,
  voiceLanguage,
}: {
  med: Medicine;
  index: number;
  t: Translate;
  narration: Narration;
  voiceLanguage: LanguageCode;
}) {
  const [open, setOpen] = useState(false);
  const details: { label: MessageKey; text: string }[] = [
    { label: "guide.howItWorks" as const, text: med.howItWorks },
    { label: "guide.howToTake" as const, text: med.howToTake },
    { label: "guide.missedDose" as const, text: med.missedDose },
    { label: "guide.storage" as const, text: med.storage },
  ].filter((d) => d.text.trim().length > 0);
  const hasDetails = details.length > 0 || med.precautions.length > 0;
  const panelId = `medicine-details-${index}`;

  return (
    <article className="glass space-y-3.5 rounded-3xl p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          {med.medicineType && (
            <span className="mb-1.5 inline-block rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
              {med.medicineType}
            </span>
          )}
          <h4 className="text-lg font-extrabold leading-snug text-foreground">{med.name}</h4>
          <p className="mt-0.5 text-sm font-semibold text-primary">{med.genericComposition}</p>
        </div>
        <ListenButton
          id={`med-${index}`}
          text={medicineNarration(med, t)}
          t={t}
          narration={narration}
          voiceLanguage={voiceLanguage}
        />
      </div>

      {med.brandNames.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t("guide.brandNames")}</p>
          <ul className="flex flex-wrap gap-1.5">
            {med.brandNames.map((brand) => (
              <li
                key={brand}
                className="rounded-full border border-border bg-card/80 px-2.5 py-1 text-xs font-bold text-foreground"
              >
                {brand}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="rounded-2xl bg-muted/70 p-3 text-sm leading-relaxed text-foreground">{med.plainPurpose}</p>

      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map((slot) => {
          const active = isDoseActive(med[slot.key]);
          const Icon = slot.icon;
          return (
            <div
              key={slot.key}
              className={`rounded-2xl border px-1.5 py-3 text-center ${
                active ? slot.active : "border-border/70 bg-card/40 text-muted-foreground/70"
              }`}
            >
              <Icon className={`mx-auto mb-1 size-5 ${active ? slot.iconActive : "opacity-50"}`} />
              <div className="text-xs font-semibold">{t(slot.label)}</div>
              <div className="mt-0.5 text-sm font-extrabold wrap-break-word">{active ? med[slot.key] : "—"}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-soft px-3 py-1.5 text-xs font-bold text-success-foreground">
          <Utensils className="size-3.5 shrink-0" />
          {med.foodInstruction}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs font-bold text-foreground">
          <Clock className="size-3.5 shrink-0 text-muted-foreground" />
          {med.duration}
        </span>
      </div>

      {hasDetails && (
        <div className="border-t border-border/70 pt-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-sm font-bold text-primary"
          >
            {open ? t("guide.lessDetails") : t("guide.moreDetails")}
            <ChevronDown className={`size-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <dl id={panelId} className="space-y-3 pt-1 pb-1 animate-fadeIn">
              {details.map((d) => (
                <div key={d.label}>
                  <dt className="text-xs font-bold text-muted-foreground">{t(d.label)}</dt>
                  <dd className="mt-0.5 text-sm leading-relaxed text-foreground">{d.text}</dd>
                </div>
              ))}
              {med.precautions.length > 0 && (
                <div className="rounded-2xl border border-warning/35 bg-warning-soft p-3">
                  <dt className="text-xs font-bold text-warning-foreground">{t("guide.precautions")}</dt>
                  <dd className="mt-1">
                    <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-warning-foreground">
                      {med.precautions.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}
    </article>
  );
}

export function GuideTab({
  t,
  guide,
  voiceLanguage,
  isSaved,
  isTranslating,
  translateFailed,
  targetLanguageName,
  narration,
  onToggleSave,
  onRetryTranslate,
  onGoToScan,
}: Props) {
  if (!guide) {
    return (
      <div className="glass space-y-3 rounded-3xl p-8 text-center animate-fadeIn">
        <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-primary-soft text-primary">
          <FileText className="size-8" />
        </div>
        <h2 className="text-lg font-extrabold text-foreground">{t("guide.emptyTitle")}</h2>
        <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">{t("guide.emptyText")}</p>
        <button
          type="button"
          onClick={onGoToScan}
          className="bg-brand-gradient mt-2 min-h-12 rounded-2xl px-6 py-3 text-sm font-extrabold text-primary-foreground shadow-glow"
        >
          {t("guide.goToScan")}
        </button>
      </div>
    );
  }

  const fullActive = narration.activeId === FULL_ID && narration.status !== "idle";
  const fullStatus = fullActive ? narration.status : "idle";
  const anyPlaying = narration.status === "playing";

  const interactionsText = guide.interactions
    .map((i) => `${i.interactingAgent}. ${t(riskStyle(i.riskLevel).label)}. ${i.explanation}`)
    .join(" ");
  const sideEffectsText = [
    guide.sideEffects.common.length > 0
      ? `${t("guide.commonEffects")}: ${guide.sideEffects.common.join(", ")}.`
      : "",
    guide.sideEffects.seekDoctorImmediately.length > 0
      ? `${t("guide.urgentEffects")}: ${guide.sideEffects.seekDoctorImmediately.join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const hasSideEffects =
    guide.sideEffects.common.length > 0 || guide.sideEffects.seekDoctorImmediately.length > 0;

  return (
    <div className="space-y-4 animate-fadeIn" aria-busy={isTranslating}>
      {isTranslating && (
        <div
          role="status"
          className="glass flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-accent-foreground"
        >
          <RefreshCw className="size-4 shrink-0 animate-spin text-primary" />
          {t("guide.translating", { language: targetLanguageName })}
        </div>
      )}
      {translateFailed && !isTranslating && (
        <div
          role="alert"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning-foreground"
        >
          <span className="min-w-0">{t("guide.translateFailed")}</span>
          <button
            type="button"
            onClick={onRetryTranslate}
            className="min-h-9 shrink-0 rounded-full bg-card px-3 py-1.5 text-xs font-extrabold text-foreground"
          >
            {t("guide.retry")}
          </button>
        </div>
      )}

      <div className={`space-y-4 transition-opacity ${isTranslating ? "pointer-events-none opacity-50" : ""}`}>
        {/* Voice player */}
        <section className="glass-ink space-y-4 rounded-3xl p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="min-w-0 truncate text-xs font-bold text-ink-muted">
              {guide.languageLabel} · {t("guide.audioGuide")}
            </span>
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={isSaved}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
                isSaved ? "bg-success text-ink" : "bg-ink-foreground/12 text-ink-foreground hover:bg-ink-foreground/20"
              }`}
            >
              {isSaved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
              {isSaved ? t("guide.saved") : t("guide.save")}
            </button>
          </div>

          <div>
            <h2 className="text-xl font-extrabold leading-snug">{guide.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{guide.directAnswer}</p>
          </div>

          <div className="rounded-2xl border border-ink-foreground/10 bg-ink-foreground/8 p-2.5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <button
                type="button"
                onClick={() => narration.toggle(FULL_ID, guide.voiceSummaryScript, voiceLanguage)}
                className="bg-brand-gradient flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-primary-foreground shadow-glow"
              >
                {fullStatus === "loading" ? (
                  <RefreshCw className="size-4 shrink-0 animate-spin" />
                ) : fullStatus === "playing" ? (
                  <Pause className="size-4 shrink-0 fill-current" />
                ) : (
                  <Play className="size-4 shrink-0 fill-current" />
                )}
                <span className="truncate">
                  {fullStatus === "loading"
                    ? t("guide.preparingVoice")
                    : fullStatus === "playing"
                      ? t("guide.pause")
                      : fullStatus === "paused"
                        ? t("guide.resume")
                        : t("guide.listen")}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                <div className="flex h-5 items-center gap-0.5 px-1" aria-hidden="true">
                  {[0, 1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      style={{ animationDelay: `${bar * 140}ms` }}
                      className={`h-5 w-1 rounded-full bg-primary-glow ${
                        anyPlaying ? "animate-eq" : "scale-y-[0.3] opacity-50"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => narration.restart(FULL_ID, guide.voiceSummaryScript, voiceLanguage)}
                  aria-label={t("guide.replay")}
                  title={t("guide.replay")}
                  className="flex size-11 items-center justify-center rounded-xl bg-ink-foreground/12 hover:bg-ink-foreground/20"
                >
                  <RotateCcw className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={narration.cycleRate}
                  aria-label={`${t("guide.speed")}: ${narration.rate}x`}
                  title={t("guide.speed")}
                  className="flex h-11 min-w-12 items-center justify-center rounded-xl bg-ink-foreground/12 px-2 text-xs font-extrabold hover:bg-ink-foreground/20"
                >
                  {narration.rate}x
                </button>
              </div>
            </div>
            <p className="mt-2 px-1 text-[11px] text-ink-muted">Powered by ElevenLabs</p>
          </div>
        </section>

        {/* Medicines */}
        {guide.medicines.length > 0 && (
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 px-1 text-sm font-bold text-muted-foreground">
              <Pill className="size-4 text-primary" /> {t("guide.schedule")}
            </h3>
            {guide.medicines.map((med, idx) => (
              <MedicineCard
                key={`${guide.id}-${idx}`}
                med={med}
                index={idx}
                t={t}
                narration={narration}
                voiceLanguage={voiceLanguage}
              />
            ))}
          </section>
        )}

        {/* Interactions */}
        {guide.interactions.length > 0 && (
          <section className="glass space-y-3 rounded-3xl p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-foreground">
                <ShieldAlert className="size-4 shrink-0 text-destructive" /> {t("guide.interactions")}
              </h3>
              <ListenButton
                id="interactions"
                text={interactionsText}
                t={t}
                narration={narration}
                voiceLanguage={voiceLanguage}
              />
            </div>
            <ul className="space-y-2.5">
              {guide.interactions.map((inter, i) => {
                const risk = riskStyle(inter.riskLevel);
                return (
                  <li key={i} className="space-y-1.5 rounded-2xl border border-border/80 bg-card/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-foreground">{inter.interactingAgent}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${risk.className}`}>
                        {t(risk.label)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{inter.explanation}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Side effects */}
        {hasSideEffects && (
          <section className="glass space-y-3 rounded-3xl p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-foreground">
                <AlertTriangle className="size-4 shrink-0 text-warning" /> {t("guide.sideEffects")}
              </h3>
              <ListenButton
                id="sideeffects"
                text={sideEffectsText}
                t={t}
                narration={narration}
                voiceLanguage={voiceLanguage}
              />
            </div>
            {guide.sideEffects.common.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t("guide.commonEffects")}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {guide.sideEffects.common.map((se, i) => (
                    <li
                      key={i}
                      className="rounded-full border border-warning/35 bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning-foreground"
                    >
                      {se}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {guide.sideEffects.seekDoctorImmediately.length > 0 && (
              <div className="rounded-2xl border border-destructive/25 bg-destructive-soft p-3">
                <p className="mb-1 text-sm font-extrabold text-destructive">{t("guide.urgentEffects")}</p>
                <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-destructive">
                  {guide.sideEffects.seekDoctorImmediately.map((urgent, i) => (
                    <li key={i}>{urgent}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Tips and disclaimer */}
        <section className="glass-ink space-y-3 rounded-3xl p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-primary-glow">
            <Info className="size-4 shrink-0" /> {t("guide.tips")}
          </h3>
          <ul className="space-y-2 text-sm leading-relaxed">
            {guide.caregiverTips.map((tip, idx) => (
              <li key={idx} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
                <span className="mt-2 size-1.5 rounded-full bg-primary-glow" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-ink-foreground/12 pt-3 text-xs leading-relaxed text-ink-muted">
            {guide.disclaimer}
          </p>
        </section>
      </div>
    </div>
  );
}

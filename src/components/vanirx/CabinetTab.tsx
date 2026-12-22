import { ChevronRight, FolderHeart, Pill, RefreshCw, ShieldCheck, Trash2, Volume2, VolumeX } from "lucide-react";
import type { Narration } from "@/hooks/use-narration";
import type { Translate } from "@/lib/i18n";
import type { Guide, LanguageCode } from "@/lib/vanirx";

const CHECK_NARRATION_ID = "cabinet-check";

interface Props {
  t: Translate;
  languageCode: LanguageCode;
  savedMeds: Guide[];
  notice: string;
  checkResult: string | null;
  isChecking: boolean;
  narration: Narration;
  onCheck: () => void;
  onOpen: (guide: Guide) => void;
  onDelete: (id: string) => void;
}

export function CabinetTab({
  t,
  languageCode,
  savedMeds,
  notice,
  checkResult,
  isChecking,
  narration,
  onCheck,
  onOpen,
  onDelete,
}: Props) {
  const readingCheck = narration.activeId === CHECK_NARRATION_ID && narration.status !== "idle";

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-1 pt-1">
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground">{t("cabinet.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("cabinet.subtitle")}</p>
        </div>
        <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-extrabold text-accent-foreground">
          {t("cabinet.count", { count: savedMeds.length })}
        </span>
      </div>

      {notice && (
        <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-medium text-warning-foreground">
          {notice}
        </p>
      )}

      {savedMeds.length >= 2 && (
        <section className="glass space-y-3 rounded-3xl p-4">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning-soft text-warning-foreground">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-foreground">{t("cabinet.checkTitle")}</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {t("cabinet.checkText", { count: savedMeds.length })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCheck}
            disabled={isChecking}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-extrabold text-ink-foreground transition-all hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
          >
            {isChecking && <RefreshCw className="size-4 animate-spin" />}
            {isChecking ? t("cabinet.checking") : t("cabinet.checkNow")}
          </button>

          {checkResult && (
            <div className="space-y-2.5 rounded-2xl border border-border bg-card/80 p-3.5 text-sm leading-relaxed text-foreground">
              <p className="whitespace-pre-line">{checkResult}</p>
              <button
                type="button"
                onClick={() => narration.toggle(CHECK_NARRATION_ID, checkResult, languageCode)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-accent-foreground"
              >
                {readingCheck ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                {readingCheck && narration.status === "loading"
                  ? t("guide.preparingVoice")
                  : readingCheck && narration.status === "playing"
                    ? t("guide.pause")
                    : t("cabinet.readAloud")}
              </button>
            </div>
          )}
        </section>
      )}

      {savedMeds.length === 0 ? (
        <div className="glass space-y-3 rounded-3xl p-8 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-primary-soft text-primary">
            <FolderHeart className="size-8" />
          </div>
          <h3 className="text-lg font-extrabold text-foreground">{t("cabinet.emptyTitle")}</h3>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">{t("cabinet.emptyText")}</p>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {savedMeds.map((item) => (
            <li
              key={item.id}
              className="glass grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-3xl p-2 transition-colors hover:border-primary/50"
            >
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-1.5 text-left"
              >
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt=""
                    loading="lazy"
                    className="size-16 shrink-0 rounded-2xl border border-border bg-card object-cover"
                  />
                ) : (
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                    <Pill className="size-7" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-bold">{item.languageLabel}</span>
                    <span className="truncate">{item.timestamp}</span>
                  </span>
                  <span className="mt-1 block truncate text-sm font-extrabold text-foreground">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.medicines.map((m) => m.name).join(", ") || item.directAnswer}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                aria-label={t("cabinet.delete")}
                className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive"
              >
                <Trash2 className="size-4.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

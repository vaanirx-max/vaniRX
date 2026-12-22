import { CheckCircle2, X } from "lucide-react";
import type { Translate } from "@/lib/i18n";
import { LANGUAGES, type Language } from "@/lib/vanirx";

interface Props {
  t: Translate;
  selected: Language;
  onSelect: (lang: Language) => void;
  onClose: () => void;
}

export function LanguageSheet({ t, selected, onSelect, onClose }: Props) {
  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-ink/60 p-3 backdrop-blur-md animate-fadeIn sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-sheet-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85%] w-full max-w-md flex-col rounded-4xl border border-border bg-card p-5 shadow-glass md:max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 pb-4">
          <div className="min-w-0">
            <h2 id="language-sheet-title" className="text-lg font-extrabold text-foreground">
              {t("lang.title")}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("lang.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-secondary"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 overflow-y-auto pb-1 md:grid-cols-3">
          {LANGUAGES.map((lang) => {
            const active = lang.code === selected.code;
            return (
              <button
                key={lang.code}
                type="button"
                lang={lang.code}
                aria-pressed={active}
                onClick={() => onSelect(lang)}
                className={`flex min-h-16 items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                  active
                    ? "border-primary bg-primary-soft text-accent-foreground shadow-glass"
                    : "border-border bg-muted/50 text-foreground hover:border-primary/50"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-base font-bold">{lang.native}</span>
                  <span className="block truncate text-xs font-medium text-muted-foreground">
                    {lang.label}
                  </span>
                </span>
                {active && <CheckCircle2 className="size-5 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

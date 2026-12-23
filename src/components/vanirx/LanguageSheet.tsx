import { CheckCircle2, Languages, X } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogPortal, DialogTitle, DialogDescription, DialogClose } from "@/components/ui/dialog";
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
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPortal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-md animate-fadeIn" />
      <DialogPrimitive.Content
        lang={selected.code}
        dir={selected.rtl ? "rtl" : "ltr"}
        className="language-panel fixed inset-x-3 bottom-3 z-50 mx-auto flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl min-h-0 flex-col overflow-hidden rounded-4xl p-5 outline-hidden animate-fadeIn sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-3rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:p-7"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 pb-4">
          <div className="min-w-0">
            <span aria-hidden="true" className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-brand-gradient text-primary-foreground shadow-glow"><Languages className="size-6" /></span>
            <DialogTitle className="text-xl font-extrabold leading-snug tracking-tight text-foreground sm:text-2xl">
              {t("lang.title")}
            </DialogTitle>
            <DialogDescription className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{t("lang.subtitle")}</DialogDescription>
          </div>
          <DialogClose
            type="button"
            aria-label={t("common.close")}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-secondary"
          >
            <X className="size-5" />
          </DialogClose>
        </div>
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary-soft/70 px-4 py-3">
          <span className="min-w-0 truncate text-sm font-bold text-accent-foreground" lang={selected.code}>{selected.native} <span className="font-medium text-muted-foreground"> / {selected.label}</span></span>
          <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
        </div>
        <div className="grid min-h-0 grid-cols-2 gap-2 overflow-y-auto overscroll-contain pr-1 pb-1 sm:grid-cols-3">
          {LANGUAGES.map((lang) => {
            const active = lang.code === selected.code;
            return (
              <button
                key={lang.code}
                type="button"
                lang={lang.code}
                aria-pressed={active}
                onClick={() => onSelect(lang)}
                className={`flex min-h-18 items-center justify-between gap-2 rounded-2xl border px-3 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? "border-primary bg-primary-soft text-accent-foreground shadow-glass"
                    : "border-card/80 bg-card/55 text-foreground shadow-xs hover:border-primary/40 hover:bg-card/90"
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
      </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

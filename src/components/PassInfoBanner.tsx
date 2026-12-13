import React from 'react';
import { ChevronDown, ChevronUp, Info, Lock, Printer, RefreshCw, ShieldCheck, X } from 'lucide-react';

interface PassInfoBannerProps {
  isUnlocked: boolean;
  lockNotice: string | null;
  storageWarning: string | null;
  onDismissNotice: () => void;
  onOpenUnlock: () => void;
}

export function PassInfoBanner({
  isUnlocked,
  lockNotice,
  storageWarning,
  onDismissNotice,
  onOpenUnlock,
}: PassInfoBannerProps) {
  const [isExpanded, setIsExpanded] = React.useState(true);

  return (
    <div className="max-w-[1260px] w-full mx-auto px-4 sm:px-6 pt-4 print:hidden space-y-2.5">
      {lockNotice && (
        <div
          role="status"
          className="max-w-[780px] mx-auto flex items-start justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-lg px-4 py-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">{lockNotice}</p>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss status notice"
            className="p-1 text-emerald-700 hover:text-emerald-950 rounded transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {storageWarning && (
        <div
          role="alert"
          className="max-w-[780px] mx-auto bg-amber-50 border border-amber-200 text-amber-950 rounded-lg px-4 py-2.5 text-xs font-medium"
        >
          {storageWarning}
        </div>
      )}

      <section
        aria-label="Important ticket and access code information"
        className="max-w-[780px] mx-auto bg-white border border-slate-200 rounded-lg shadow-[0_1px_4px_rgba(15,23,42,0.04)] overflow-hidden"
      >
        <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            {isUnlocked ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-slate-600 shrink-0" />
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold text-slate-900">
                {isUnlocked
                  ? 'Unlocked: Ready to Edit, Save, or Print'
                  : 'Locked: Access Code Needed to Edit, Save, or Print'}
              </span>
              <span className="text-slate-500 hidden sm:inline">
                {isUnlocked
                  ? 'Your code stays reusable until you print or export.'
                  : 'Your saved details remain intact across refreshes.'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isUnlocked && (
              <button
                type="button"
                onClick={onOpenUnlock}
                className="text-xs font-semibold text-slate-900 hover:text-slate-700 underline underline-offset-2 whitespace-nowrap"
              >
                Unlock
              </button>
            )}
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {isExpanded ? 'Hide Info' : 'Important Info'}
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <Printer className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">1 Code = 1 Printed or Saved Ticket</div>
                <p className="mt-0.5 leading-relaxed">
                  Entering a code unlocks editing and logo placement. As soon as you print, export PNG, or download PDF, that code is used up and cannot be used again.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Auto-Locks After Print or Export</div>
                <p className="mt-0.5 leading-relaxed">
                  Once a ticket is printed or saved as an image/PDF, the pass locks again automatically. Enter a new unused code to edit or print another copy.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Still Works If Never Printed or Saved</div>
                <p className="mt-0.5 leading-relaxed">
                  If you only edit, click Lock, or refresh before printing or saving an image/PDF, your code is not burned and still works next time you enter it.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <RefreshCw className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Inputs Saved Across Page Refreshes</div>
                <p className="mt-0.5 leading-relaxed">
                  All typed flight details, passenger info, and custom logos save automatically in your browser and never clear when refreshing or re-locking.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

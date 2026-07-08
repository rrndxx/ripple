"use client";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type WorksheetCardProps = {
  itemNumber: number;
  cause: string;
  effect: string;
  onCauseChange?: (value: string) => void;
  onEffectChange?: (value: string) => void;
  readOnly?: boolean;
  className?: string;
};

export function WorksheetCard({
  itemNumber,
  cause,
  effect,
  onCauseChange,
  onEffectChange,
  readOnly = false,
  className,
}: WorksheetCardProps) {
  return (
    <section className={cn("rounded-xl border border-blue-100 bg-white/96 p-4 shadow-sm sm:p-5 text-center", className)}>
      <h3 className="mb-3 text-base font-bold tracking-tight text-slate-900 sm:text-lg">Item {itemNumber}</h3>

      <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-4">
        <div className="flex h-full flex-col rounded-md border-[3px] border-slate-900 bg-white p-3">
          <p className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-slate-800">Cause</p>
          <Textarea
            value={cause}
            onChange={(event) => onCauseChange?.(event.target.value)}
            readOnly={readOnly}
            className="min-h-[150px] flex-1 resize-y border-0 p-0 text-base leading-relaxed shadow-none focus-visible:ring-0"
            placeholder="What happened first?"
          />
        </div>

        <div className="flex items-center justify-center text-4xl font-bold text-blue-700" aria-hidden="true">
          &rarr;
        </div>

        <div className="flex h-full flex-col rounded-md border-[3px] border-slate-900 bg-white p-3">
          <p className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-slate-800">Effect</p>
          <Textarea
            value={effect}
            onChange={(event) => onEffectChange?.(event.target.value)}
            readOnly={readOnly}
            className="min-h-[150px] flex-1 resize-y border-0 p-0 text-base leading-relaxed shadow-none focus-visible:ring-0"
            placeholder="What happened as a result?"
          />
        </div>
      </div>
    </section>
  );
}

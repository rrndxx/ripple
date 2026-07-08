import { WorksheetCard } from "@/components/student/worksheet-card";
import type { CauseEffectItem } from "@/lib/types";

type StudentWorksheetViewProps = {
  studentName: string;
  items: CauseEffectItem[];
};

export function StudentWorksheetView({ studentName, items }: StudentWorksheetViewProps) {
  return (
    <div className="space-y-4 text-center">
      <header>
        <h2 className="text-xl font-bold text-zinc-900">{studentName}</h2>
        <p className="text-sm text-zinc-600">Submitted worksheet responses</p>
      </header>

      <div className="space-y-3">
        {items.map((item) => (
          <WorksheetCard key={item.itemNumber} itemNumber={item.itemNumber} cause={item.cause} effect={item.effect} readOnly />
        ))}
      </div>
    </div>
  );
}

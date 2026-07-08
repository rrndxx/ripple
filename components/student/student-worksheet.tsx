"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { WorksheetCard } from "@/components/student/worksheet-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchJson, upsertResponses } from "@/lib/api";
import { launchConfetti } from "@/lib/confetti";
import { playClickSound, playSuccessSound } from "@/lib/sound";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import type { CauseEffectItem, ResponseRow, Room, Student } from "@/lib/types";

type StudentWorksheetProps = {
  initialRoom: Room;
  initialStudent: Student;
  initialResponses: ResponseRow[];
};

function mapResponsesToItems(numberOfItems: number, responses: ResponseRow[]) {
  const byItem = new Map<number, ResponseRow>();
  responses.forEach((response) => byItem.set(response.item_number, response));

  return Array.from({ length: numberOfItems }, (_, index): CauseEffectItem => {
    const itemNumber = index + 1;
    const row = byItem.get(itemNumber);

    return {
      itemNumber,
      cause: row?.cause ?? "",
      effect: row?.effect ?? "",
    };
  });
}

export function StudentWorksheet({ initialRoom, initialStudent, initialResponses }: StudentWorksheetProps) {
  const router = useRouter();
  const [room, setRoom] = useState(initialRoom);
  const [student, setStudent] = useState(initialStudent);
  const [items, setItems] = useState<CauseEffectItem[]>(() => mapResponsesToItems(initialRoom.number_of_items, initialResponses));
  const [saving, setSaving] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const isReadOnly = room.locked || room.status === "ended";

  useEffect(() => {
    const supabase = getBrowserSupabaseClient();

    const roomChannel = supabase
      .channel(`student-room-${room.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` },
        (payload) => {
          setRoom((prev) => ({ ...prev, ...(payload.new as Partial<Room>) }));
        },
      )
      .subscribe();

    const studentChannel = supabase
      .channel(`student-status-${student.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "students", filter: `id=eq.${student.id}` },
        (payload) => {
          setStudent((prev) => ({ ...prev, ...(payload.new as Partial<Student>) }));
        },
      )
      .subscribe();

    const typingChannel = supabase
      .channel(`typing-${room.id}`)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          typingChannelRef.current = typingChannel;
        }
      });

    return () => {
      roomChannel.unsubscribe();
      studentChannel.unsubscribe();
      void typingChannel.send({
        type: "broadcast",
        event: "typing",
        payload: { studentId: student.id, isTyping: false },
      });
      typingChannel.unsubscribe();

      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [room.id, student.id]);

  useEffect(() => {
    if (isReadOnly) {
      return;
    }

    const timer = window.setTimeout(async () => {
      setSaving(true);
      try {
        await upsertResponses(student.id, items);
        setLastSavedAt(new Date());
      } finally {
        setSaving(false);
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [items, isReadOnly, student.id]);

  const completion = useMemo(() => {
    const completed = items.filter((item) => item.cause.trim() && item.effect.trim()).length;
    return { completed, total: items.length };
  }, [items]);

  function updateItem(itemNumber: number, field: "cause" | "effect", value: string) {
    setItems((current) =>
      current.map((item) => (item.itemNumber === itemNumber ? { ...item, [field]: value } : item)),
    );

    if (!isReadOnly && typingChannelRef.current) {
      void typingChannelRef.current.send({
        type: "broadcast",
        event: "typing",
        payload: { studentId: student.id, isTyping: true },
      });

      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = window.setTimeout(() => {
        if (typingChannelRef.current) {
          void typingChannelRef.current.send({
            type: "broadcast",
            event: "typing",
            payload: { studentId: student.id, isTyping: false },
          });
        }
      }, 1200);
    }
  }

  async function submitWorksheet() {
    setSubmitLoading(true);

    try {
      await upsertResponses(student.id, items);
      await fetchJson(`/api/students/${student.id}/submit`, { method: "POST" });

      const supabase = getBrowserSupabaseClient();
      const submitChannel = supabase.channel(`room-events-${room.room_code}`);
      submitChannel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void submitChannel.send({
            type: "broadcast",
            event: "student_submitted",
            payload: { studentId: student.id, roomCode: room.room_code },
          });

          window.setTimeout(() => {
            submitChannel.unsubscribe();
          }, 250);
        }
      });

      await launchConfetti();
      await playSuccessSound();

      setStudent((current) => ({ ...current, submitted: true }));
    } finally {
      setSubmitLoading(false);
    }
  }

  return (
    <div className="min-h-screen py-5 sm:py-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-5 px-4 sm:px-6">
        <Card className="animate-rise-in border-blue-100 bg-white/92">
          <CardHeader className="space-y-3 pb-4 text-center">
            <div className="flex justify-center">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  void playClickSound();
                  router.push("/student");
                }}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Cause and Effect Worksheet</CardTitle>
              <Badge variant={isReadOnly ? "warning" : "success"}>{isReadOnly ? "Locked" : "Open"}</Badge>
            </div>
            <CardDescription className="text-sm sm:text-base">
              Student: <span className="font-semibold text-slate-900">{student.name}</span> | Room: {room.room_code}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-4 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2 text-center">
              <p className="text-sm text-slate-700">
                Completed {completion.completed} of {completion.total} items
              </p>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {lastSavedAt ? `Saved ${lastSavedAt.toLocaleTimeString()}` : "Autosave enabled"}
              </div>
            </div>

            {student.submitted && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
                Worksheet submitted. You can continue editing until the teacher locks responses.
              </div>
            )}
          </CardContent>
        </Card>

        <div className="w-full space-y-4">
          {items.map((item) => (
            <WorksheetCard
              key={item.itemNumber}
              itemNumber={item.itemNumber}
              cause={item.cause}
              effect={item.effect}
              onCauseChange={(value) => updateItem(item.itemNumber, "cause", value)}
              onEffectChange={(value) => updateItem(item.itemNumber, "effect", value)}
              readOnly={isReadOnly}
            />
          ))}
        </div>

        <div className="sticky bottom-3 z-10 flex justify-center">
          <Button size="lg" onClick={submitWorksheet} disabled={isReadOnly || submitLoading}>
            {submitLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit
          </Button>
        </div>
      </div>
    </div>
  );
}

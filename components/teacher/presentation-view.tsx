"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Maximize, Minimize } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorksheetCard } from "@/components/student/worksheet-card";
import { fetchJson } from "@/lib/api";
import { playClickSound } from "@/lib/sound";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { resolveTeacherAccess } from "@/lib/teacher-access";
import type { CauseEffectItem, ResponseRow, Room, Student } from "@/lib/types";

type PresentationViewProps = {
  roomCode: string;
  initialStudentId?: string;
  initialHideNames?: boolean;
};

function toWorksheetItems(responses: ResponseRow[], numberOfItems: number): CauseEffectItem[] {
  const map = new Map<number, ResponseRow>();
  responses.forEach((response) => map.set(response.item_number, response));

  return Array.from({ length: numberOfItems }, (_, index) => {
    const itemNumber = index + 1;
    const row = map.get(itemNumber);
    return {
      itemNumber,
      cause: row?.cause ?? "",
      effect: row?.effect ?? "",
    };
  });
}

export function PresentationView({ roomCode, initialStudentId, initialHideNames = false }: PresentationViewProps) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(initialStudentId ?? null);
  const [items, setItems] = useState<CauseEffectItem[]>([]);
  const [hideNames, setHideNames] = useState(initialHideNames);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasTeacherAccess, setHasTeacherAccess] = useState(false);
  const [teacherAccessReady, setTeacherAccessReady] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const access = resolveTeacherAccess(roomCode);
      setHasTeacherAccess(access.authorized);
      setTeacherAccessReady(true);
    }, 0);

    return () => window.clearTimeout(id);
  }, [roomCode]);

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const submittedStudents = useMemo(() => students.filter((student) => student.submitted), [students]);

  const loadRoom = useCallback(async () => {
    const data = await fetchJson<{ room: Room; students: Student[] }>(`/api/rooms/${roomCode}`);
    setRoom(data.room);
    setStudents(data.students);

    if (!selectedStudentId && data.students.length) {
      const firstSubmitted = data.students.find((student) => student.submitted) ?? data.students[0];
      setSelectedStudentId(firstSubmitted.id);
    }
  }, [roomCode, selectedStudentId]);

  useEffect(() => {
    if (!hasTeacherAccess) {
      return;
    }

    const id = window.setTimeout(() => {
      void loadRoom();
    }, 0);

    return () => window.clearTimeout(id);
  }, [hasTeacherAccess, loadRoom]);

  useEffect(() => {
    if (!hasTeacherAccess) {
      return;
    }

    if (!selectedStudentId) {
      const id = window.setTimeout(() => {
        setItems([]);
      }, 0);

      return () => window.clearTimeout(id);
    }

    let cancelled = false;

    async function loadStudent() {
      const data = await fetchJson<{ room: Room; student: Student; responses: ResponseRow[] }>(`/api/students/${selectedStudentId}`);
      if (!cancelled) {
        setItems(toWorksheetItems(data.responses, data.room.number_of_items));
      }
    }

    const id = window.setTimeout(() => {
      void loadStudent();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [hasTeacherAccess, selectedStudentId]);

  useEffect(() => {
    if (!room || !hasTeacherAccess) {
      return;
    }

    const supabase = getBrowserSupabaseClient();

    const roomChannel = supabase
      .channel(`present-room-${room.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "students", filter: `room_id=eq.${room.id}` },
        () => {
          void loadRoom();
        },
      )
      .subscribe();

    return () => {
      roomChannel.unsubscribe();
    };
  }, [hasTeacherAccess, room, loadRoom]);

  if (!teacherAccessReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3efe8] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl text-center">
          <Card className="animate-rise-in">
            <CardHeader>
              <CardTitle>Checking Teacher Access</CardTitle>
            </CardHeader>
            <CardContent className="text-zinc-600">Validating local teacher session key.</CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!hasTeacherAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3efe8] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl text-center">
          <Card className="animate-rise-in">
            <CardHeader>
              <CardTitle>Teacher Session Key Required</CardTitle>
            </CardHeader>
            <CardContent className="text-zinc-600">
              Open Presentation Mode from the teacher dashboard or use the full teacher link that includes the session key.
            </CardContent>
            <CardContent className="pt-0">
              <Button
                variant="outline"
                onClick={() => {
                  void playClickSound();
                  router.push("/");
                }}
              >
                <ArrowLeft className="h-4 w-4" /> Back Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  async function pickRandomStudent() {
    if (!submittedStudents.length) {
      return;
    }

    const random = submittedStudents[Math.floor(Math.random() * submittedStudents.length)];
    setSelectedStudentId(random.id);
  }

  function selectNext(direction: 1 | -1) {
    if (!submittedStudents.length) {
      return;
    }

    const index = submittedStudents.findIndex((student) => student.id === selectedStudentId);
    const next = submittedStudents[(index + direction + submittedStudents.length) % submittedStudents.length];
    setSelectedStudentId(next.id);
  }

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
      return;
    }

    await document.exitFullscreen();
    setIsFullscreen(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-4 text-center">
        <header className="animate-rise-in rounded-xl border border-blue-100 bg-white/92 px-4 py-3 shadow-sm sm:px-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                void playClickSound();
                router.push(`/teacher/${roomCode}`);
              }}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Presentation Mode</h1>
            <span className="rounded bg-blue-700 px-3 py-1 text-sm font-semibold text-white">Room {roomCode}</span>
            <Button
              variant="outline"
              onClick={() => {
                selectNext(-1);
                void playClickSound();
              }}
              disabled={!submittedStudents.length}
            >
              Previous Student
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                selectNext(1);
                void playClickSound();
              }}
              disabled={!submittedStudents.length}
            >
              Next Student
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                void pickRandomStudent();
                void playClickSound();
              }}
              disabled={!submittedStudents.length}
            >
              Random
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setHideNames((current) => !current);
                void playClickSound();
              }}
            >
              {hideNames ? "Reveal Names" : "Hide Names"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                void toggleFullscreen();
                void playClickSound();
              }}
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />} Fullscreen
            </Button>
          </div>
        </header>

        <main className="animate-rise-in rounded-xl border border-blue-100 bg-white/92 p-4 text-center shadow-sm sm:p-6">
          <div className="mb-5 border-b border-blue-100 pb-3">
            <p className="text-sm uppercase tracking-wide text-slate-500">Student</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {hideNames ? "Anonymous Student" : selectedStudent?.name ?? "No student selected"}
            </h2>
          </div>

          <div className="space-y-4">
            {items.map((item) => (
              <WorksheetCard key={item.itemNumber} itemNumber={item.itemNumber} cause={item.cause} effect={item.effect} readOnly />
            ))}
            {!items.length && <p className="text-slate-600">No worksheet selected.</p>}
          </div>
        </main>
      </div>
    </div>
  );
}

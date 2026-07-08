"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Lock, LockOpen, Pause, Play, Presentation, Square } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FloatingBackButton } from "@/components/ui/floating-back-button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentWorksheetView } from "@/components/teacher/student-worksheet-view";
import { fetchJson } from "@/lib/api";
import { REAL_ANSWER_KEY } from "@/lib/answer-key";
import { launchConfetti } from "@/lib/confetti";
import { playClickSound } from "@/lib/sound";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { resolveTeacherAccess } from "@/lib/teacher-access";
import type { CauseEffectItem, ResponseRow, Room, Student } from "@/lib/types";

type TeacherDashboardProps = {
  initialRoom: Room;
  initialStudents: Student[];
};

type StudentWorksheet = {
  student: Student;
  items: CauseEffectItem[];
};

type PresentationMode = "manual" | "random";

function formatTimer(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function toWorksheetItems(responses: ResponseRow[], numberOfItems: number): CauseEffectItem[] {
  const byItem = new Map<number, ResponseRow>();
  responses.forEach((row) => byItem.set(row.item_number, row));

  return Array.from({ length: numberOfItems }, (_, index) => {
    const itemNumber = index + 1;
    const row = byItem.get(itemNumber);
    return {
      itemNumber,
      cause: row?.cause ?? "",
      effect: row?.effect ?? "",
    };
  });
}

export function TeacherDashboard({ initialRoom, initialStudents }: TeacherDashboardProps) {
  const router = useRouter();
  const [room, setRoom] = useState<Room>(initialRoom);
  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [remainingSeconds, setRemainingSeconds] = useState((initialRoom.timer_minutes ?? 0) * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [studentWorksheet, setStudentWorksheet] = useState<StudentWorksheet | null>(null);
  const [loadingWorksheet, setLoadingWorksheet] = useState(false);
  const [presentationMode, setPresentationMode] = useState<PresentationMode>("manual");
  const [presentedStudentId, setPresentedStudentId] = useState<string | null>(null);
  const [hideNames, setHideNames] = useState(false);
  const [showRealAnswers, setShowRealAnswers] = useState(false);
  const [hasTeacherAccess, setHasTeacherAccess] = useState(false);
  const [teacherAccessReady, setTeacherAccessReady] = useState(false);
  const [typingStudentIds, setTypingStudentIds] = useState<Record<string, boolean>>({});
  const typingTimersRef = useRef<Record<string, number>>({});

  const submittedStudents = useMemo(() => students.filter((student) => student.submitted), [students]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const access = resolveTeacherAccess(room.room_code);
      setHasTeacherAccess(access.authorized);
      setTeacherAccessReady(true);
    }, 0);

    return () => window.clearTimeout(id);
  }, [room.room_code]);

  const refreshRoom = useCallback(async () => {
    const data = await fetchJson<{ room: Room; students: Student[] }>(`/api/rooms/${room.room_code}`);
    setRoom(data.room);
    setStudents(data.students);
  }, [room.room_code]);

  const updateRoomState = useCallback(
    async (updates: { locked?: boolean; status?: "active" | "ended" }) => {
      const data = await fetchJson<{ room: Room }>(`/api/rooms/${room.room_code}/state`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });

      setRoom(data.room);
    },
    [room.room_code],
  );

  useEffect(() => {
    if (!hasTeacherAccess) {
      return;
    }

    const supabase = getBrowserSupabaseClient();

    const roomChannel = supabase
      .channel(`room-${room.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` },
        (payload) => {
          setRoom((previous) => ({ ...previous, ...(payload.new as Partial<Room>) }));
        },
      )
      .subscribe();

    const studentChannel = supabase
      .channel(`students-${room.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "students", filter: `room_id=eq.${room.id}` },
        () => {
          void refreshRoom();
        },
      )
      .subscribe();

    const typingChannel = supabase
      .channel(`typing-${room.id}`)
      .on("broadcast", { event: "typing" }, (event) => {
        const payload = event.payload as { studentId?: string; isTyping?: boolean };
        const studentId = payload.studentId;

        if (!studentId) {
          return;
        }

        if (payload.isTyping) {
          setTypingStudentIds((current) => ({ ...current, [studentId]: true }));

          if (typingTimersRef.current[studentId]) {
            window.clearTimeout(typingTimersRef.current[studentId]);
          }

          typingTimersRef.current[studentId] = window.setTimeout(() => {
            setTypingStudentIds((current) => {
              const next = { ...current };
              delete next[studentId];
              return next;
            });
          }, 1600);

          return;
        }

        if (typingTimersRef.current[studentId]) {
          window.clearTimeout(typingTimersRef.current[studentId]);
          delete typingTimersRef.current[studentId];
        }

        setTypingStudentIds((current) => {
          const next = { ...current };
          delete next[studentId];
          return next;
        });
      })
      .subscribe();

    const roomEventsChannel = supabase
      .channel(`room-events-${room.room_code}`)
      .on("broadcast", { event: "student_joined" }, () => {
        void refreshRoom();
      })
      .on("broadcast", { event: "student_submitted" }, () => {
        void refreshRoom();
        void launchConfetti();
      })
      .subscribe();

    return () => {
      roomChannel.unsubscribe();
      studentChannel.unsubscribe();
      typingChannel.unsubscribe();
      roomEventsChannel.unsubscribe();

      Object.values(typingTimersRef.current).forEach((timer) => window.clearTimeout(timer));
      typingTimersRef.current = {};
    };
  }, [hasTeacherAccess, refreshRoom, room.id, room.room_code]);

  useEffect(() => {
    if (!isTimerRunning) {
      return;
    }

    const timer = window.setInterval(() => {
      setRemainingSeconds((current) => {
        if (current <= 1) {
          setIsTimerRunning(false);
          if (!room.locked && room.lock_after_timer_ends) {
            void updateRoomState({ locked: true });
          }
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isTimerRunning, room.locked, room.lock_after_timer_ends, updateRoomState]);

  async function openStudentWorksheet(student: Student) {
    setLoadingWorksheet(true);
    setActiveStudentId(student.id);

    try {
      const data = await fetchJson<{ room: Room; student: Student; responses: ResponseRow[] }>(`/api/students/${student.id}`);
      setStudentWorksheet({
        student: data.student,
        items: toWorksheetItems(data.responses, data.room.number_of_items),
      });
    } finally {
      setLoadingWorksheet(false);
    }
  }

  async function pickRandomPresentedStudent() {
    if (!submittedStudents.length) {
      return;
    }

    const randomIndex = Math.floor(Math.random() * submittedStudents.length);
    const target = submittedStudents[randomIndex];
    setPresentedStudentId(target.id);
    await openStudentWorksheet(target);
  }

  function selectNextStudent(direction: 1 | -1) {
    if (!submittedStudents.length) {
      return;
    }

    const currentIndex = submittedStudents.findIndex((student) => student.id === presentedStudentId);
    const normalizedIndex = currentIndex === -1 ? 0 : currentIndex;
    const nextIndex = (normalizedIndex + direction + submittedStudents.length) % submittedStudents.length;
    const target = submittedStudents[nextIndex];
    setPresentedStudentId(target.id);
    void openStudentWorksheet(target);
  }

  function openPresentationWindow() {
    if (!hasTeacherAccess) {
      return;
    }

    const params = new URLSearchParams();
    const token = new URLSearchParams(window.location.search).get("t");

    if (studentWorksheet?.student.id) {
      params.set("studentId", studentWorksheet.student.id);
    }

    params.set("hideNames", String(hideNames));
    if (token) {
      params.set("t", token);
    }

    window.open(`/teacher/${room.room_code}/present?${params.toString()}`, "_blank", "noopener,noreferrer");
  }

  if (!teacherAccessReady) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>Checking Teacher Access</CardTitle>
            <CardDescription>Validating local classroom session key.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!hasTeacherAccess) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle>Teacher Session Key Required</CardTitle>
            <CardDescription>
              This room needs the teacher link that includes a session key. Reopen the room from the device that created it,
              or use the full teacher URL shared at creation time.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-4 py-6 sm:px-6 lg:px-8 text-center">
      <div className="grid w-full gap-4 md:grid-cols-12 md:grid-rows-[minmax(18rem,18rem)_minmax(35rem,35rem)]">
        <Card className="animate-rise-in border-blue-100 bg-white/92 md:col-span-8 md:row-span-1">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">Room: {room.room_code}</CardTitle>
            <CardDescription>Live classroom monitor for cause and effect activity</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant={room.status === "active" ? "success" : "secondary"}>
                {room.status === "active" ? "Activity Active" : "Activity Ended"}
              </Badge>
              <Badge variant={room.locked ? "warning" : "success"}>{room.locked ? "Locked" : "Unlocked"}</Badge>
              <Badge variant="secondary">{students.length} Students Joined</Badge>
              <Badge variant="secondary">{submittedStudents.length} Submitted</Badge>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  setIsTimerRunning(true);
                  void playClickSound();
                }}
                disabled={remainingSeconds === 0 || room.status !== "active"}
              >
                <Play className="h-4 w-4" /> Start
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsTimerRunning(false);
                  void playClickSound();
                }}
              >
                <Pause className="h-4 w-4" /> Pause
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void updateRoomState({ locked: !room.locked });
                  void playClickSound();
                }}
              >
                {room.locked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {room.locked ? "Unlock" : "Lock"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void updateRoomState({ status: room.status === "active" ? "ended" : "active" });
                  void playClickSound();
                }}
              >
                <Square className="h-4 w-4" />
                {room.status === "active" ? "End Activity" : "Reopen Activity"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  router.refresh();
                  void playClickSound();
                }}
              >
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-rise-in border-blue-100 bg-white/92 md:col-span-4 md:row-span-1">
          <CardHeader className="items-center text-center">
            <CardTitle>Timer</CardTitle>
            <CardDescription>{room.timer_minutes ? "Configured countdown" : "No timer configured"}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="font-mono text-4xl font-bold tracking-wider text-slate-900">{formatTimer(remainingSeconds)}</p>
          </CardContent>
        </Card>
        <Card className="animate-rise-in border-blue-100 bg-white/92 md:col-span-7 md:row-span-1">
          <CardHeader className="items-center text-center">
            <CardTitle>Students</CardTitle>
            <CardDescription>Join, typing, and submission status update instantly</CardDescription>
          </CardHeader>
          <CardContent className="h-[calc(100%-6rem)]">
            <ScrollArea className="h-full pr-3">
              <div className="space-y-2">
                {students.map((student) => (
                  <button
                    type="button"
                    key={student.id}
                    className="flex w-full items-center justify-between rounded-md border border-blue-100 bg-white px-3 py-2 text-left transition-colors hover:bg-blue-50/60"
                    onClick={() => openStudentWorksheet(student)}
                  >
                    <span className="font-semibold text-slate-900">{student.name}</span>
                    {typingStudentIds[student.id] ? (
                      <Badge variant="secondary">Typing...</Badge>
                    ) : (
                      <Badge variant={student.submitted ? "success" : "warning"}>
                        {student.submitted ? "Submitted" : "Answering"}
                      </Badge>
                    )}
                  </button>
                ))}
                {!students.length && <p className="text-sm text-slate-600">No students have joined yet.</p>}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="animate-rise-in border-blue-100 bg-white/92 md:col-span-5 md:row-span-1">
          <CardHeader className="items-center text-center">
            <CardTitle>Presentation Mode</CardTitle>
            <CardDescription>Choose and display student worksheets to class</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={presentationMode} onValueChange={(value) => setPresentationMode(value as PresentationMode)}>
              <TabsList className="w-full">
                <TabsTrigger value="manual" className="w-full">
                  Manual
                </TabsTrigger>
                <TabsTrigger value="random" className="w-full">
                  Random
                </TabsTrigger>
              </TabsList>

              <TabsContent value="manual" className="space-y-3">
                <p className="text-sm text-slate-600">Select from submitted worksheets using previous and next controls.</p>
                <div className="flex justify-center gap-2">
                  <Button variant="outline" onClick={() => selectNextStudent(-1)} disabled={!submittedStudents.length}>
                    Previous Student
                  </Button>
                  <Button variant="outline" onClick={() => selectNextStudent(1)} disabled={!submittedStudents.length}>
                    Next Student
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="random" className="space-y-3">
                <p className="text-sm text-slate-600">Randomly pick one submitted worksheet.</p>
                <Button onClick={pickRandomPresentedStudent} disabled={!submittedStudents.length}>
                  Pick Random Worksheet
                </Button>
              </TabsContent>
            </Tabs>

            <Separator />

            <div className="flex items-center justify-center gap-3 rounded-md border border-blue-100 bg-blue-50/50 p-3">
              <span className="text-sm font-medium">Hide student names</span>
              <Switch checked={hideNames} onCheckedChange={setHideNames} />
            </div>

            <Button
              className="w-full"
              onClick={() => {
                openPresentationWindow();
                void playClickSound();
              }}
              disabled={!studentWorksheet}
            >
              <Presentation className="h-4 w-4" /> Present
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => {
                setShowRealAnswers((current) => !current);
                await playClickSound();
                await launchConfetti();
              }}
            >
              <CheckCircle2 className="h-4 w-4" />
              {showRealAnswers ? "Hide Real Answers" : "Show Real Answers"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {showRealAnswers && (
        <Card className="animate-rise-in border-teal-200 bg-teal-50/60">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-xl font-bold text-slate-900">Real Answers</CardTitle>
            <CardDescription>Answer key for paragraphs 5 to 9</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {REAL_ANSWER_KEY.map((item) => (
              <div key={item.label} className="rounded-lg border border-teal-200 bg-white p-4 text-center">
                <p className="font-semibold text-slate-900">{item.label}</p>
                <p className="mt-2 text-sm text-slate-700">
                  <span className="font-semibold">Cause:</span> {item.cause}
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  <span className="font-semibold">Effect:</span> {item.effect}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(activeStudentId)} onOpenChange={(isOpen) => !isOpen && setActiveStudentId(null)}>
        <DialogTrigger className="hidden" />
        <DialogContent className="max-h-[88vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>Student Worksheet</DialogTitle>
            <DialogDescription>View individual cause and effect responses</DialogDescription>
          </DialogHeader>

          {loadingWorksheet ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
            </div>
          ) : studentWorksheet ? (
            <ScrollArea className="h-[68vh] pr-3">
              <StudentWorksheetView studentName={hideNames ? "Anonymous Student" : studentWorksheet.student.name} items={studentWorksheet.items} />
            </ScrollArea>
          ) : null}
        </DialogContent>
      </Dialog>

      <FloatingBackButton
        onClick={() => {
          void playClickSound();
          router.push("/");
        }}
      />
    </div>
  );
}

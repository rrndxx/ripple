"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, SquarePen, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEFAULT_ITEMS, MAX_ITEMS, MIN_ITEMS } from "@/lib/constants";
import { fetchJson } from "@/lib/api";
import { generateTeacherToken, saveTeacherToken } from "@/lib/teacher-access";
import type { Room } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const [role, setRole] = useState<"teacher" | "student">("teacher");
  const [items, setItems] = useState(DEFAULT_ITEMS);
  const [timerMinutes, setTimerMinutes] = useState<string>("");
  const [lockAfterTimerEnds, setLockAfterTimerEnds] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const timerValue = timerMinutes.trim() ? Number(timerMinutes) : null;
      const payload = {
        numberOfItems: Math.max(MIN_ITEMS, Math.min(MAX_ITEMS, items)),
        timerMinutes: timerValue && timerValue > 0 ? timerValue : null,
        lockAfterTimerEnds,
      };

      const data = await fetchJson<{ room: Room }>("/api/rooms", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const teacherToken = generateTeacherToken();
      saveTeacherToken(data.room.room_code, teacherToken);
      router.push(`/teacher/${data.room.room_code}?t=${teacherToken}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to create room.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_20%,rgba(59,130,246,0.20),transparent_36%),radial-gradient(circle_at_86%_0%,rgba(20,184,166,0.22),transparent_32%)]" />

      <main className="relative mx-auto w-full max-w-6xl space-y-6">
        <Card className="overflow-hidden border-blue-100 bg-white/85">
          <CardHeader>
            <CardTitle className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Cause and Effect Classroom</CardTitle>
            <CardDescription className="text-base text-slate-600">
              Pick your role first, then launch the activity flow.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Tabs value={role} onValueChange={(value) => setRole(value as "teacher" | "student")}>
              <TabsList className="h-auto w-full grid-cols-2 gap-2 bg-blue-50 p-2 sm:grid">
                <TabsTrigger value="teacher" className="h-12 text-sm font-semibold">
                  <SquarePen className="h-4 w-4" /> Teacher
                </TabsTrigger>
                <TabsTrigger value="student" className="h-12 text-sm font-semibold">
                  <GraduationCap className="h-4 w-4" /> Student
                </TabsTrigger>
              </TabsList>

              <TabsContent value="teacher" className="mt-4">
                <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
                  <Card className="border-blue-100 bg-gradient-to-br from-blue-50 to-white">
                    <CardHeader>
                      <CardTitle className="text-2xl text-slate-900">Teacher Workspace</CardTitle>
                      <CardDescription>
                        Create a room code, monitor students in realtime, and present submitted worksheets.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="rounded-xl border border-blue-100 bg-white/80 p-4 text-sm text-slate-700">
                        Teacher flow: Create room &rarr; Start activity &rarr; Monitor joins and submissions &rarr; Present responses
                      </div>
                      <div className="rounded-xl border border-blue-100 bg-white/80 p-4 text-sm text-slate-700">
                        Students can submit once and keep editing until you lock the room.
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-blue-200">
                    <CardHeader>
                      <CardTitle>Create Room</CardTitle>
                      <CardDescription>Set worksheet size and timer configuration.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form className="space-y-4" onSubmit={createRoom}>
                        <div className="space-y-2">
                          <Label htmlFor="items">Number of Cause and Effect Items</Label>
                          <Input
                            id="items"
                            type="number"
                            min={MIN_ITEMS}
                            max={MAX_ITEMS}
                            value={items}
                            onChange={(event) => setItems(Number(event.target.value || DEFAULT_ITEMS))}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="timer">Time Limit in Minutes (Optional)</Label>
                          <Input
                            id="timer"
                            type="number"
                            min={1}
                            value={timerMinutes}
                            onChange={(event) => setTimerMinutes(event.target.value)}
                            placeholder="Leave blank for no timer"
                          />
                        </div>

                        <div className="flex items-center justify-between rounded-md border border-blue-100 bg-blue-50/60 px-3 py-2">
                          <Label htmlFor="lock-toggle">Lock after timer ends</Label>
                          <Switch id="lock-toggle" checked={lockAfterTimerEnds} onCheckedChange={setLockAfterTimerEnds} />
                        </div>

                        {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

                        <Button type="submit" className="w-full" disabled={loading}>
                          <Users className="h-4 w-4" />
                          {loading ? "Creating Room..." : "Create and Start Activity"}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="student" className="mt-4">
                <Card className="border-teal-100 bg-gradient-to-br from-teal-50 to-white">
                  <CardHeader>
                    <CardTitle className="text-2xl text-slate-900">Student Join</CardTitle>
                    <CardDescription>
                      Go to the student join page and enter your name and room code.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-600">Student flow: Join &rarr; Fill worksheet &rarr; Submit</p>
                    <Button asChild>
                      <Link href="/student">Go to /student</Link>
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            <div className="rounded-lg border border-blue-100 bg-white p-4 text-xs text-slate-500">
              This app supports realtime joins, submissions, and teacher presentation controls.
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

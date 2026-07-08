"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, LockKeyhole, SquarePen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FloatingBackButton } from "@/components/ui/floating-back-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_ITEMS, MAX_ITEMS, MIN_ITEMS } from "@/lib/constants";
import { fetchJson } from "@/lib/api";
import { generateTeacherToken, saveTeacherToken, teacherStorageKey } from "@/lib/teacher-access";
import { launchConfetti } from "@/lib/confetti";
import { playClickSound, playErrorSound, playSuccessSound } from "@/lib/sound";
import type { Room } from "@/lib/types";

type Mode = "teacher" | "student" | null;

const TEACHER_PASSWORD = "smart";

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [teacherPassword, setTeacherPassword] = useState("");
  const [teacherUnlocked, setTeacherUnlocked] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [items, setItems] = useState(DEFAULT_ITEMS);
  const [timerMinutes, setTimerMinutes] = useState<string>("");
  const [lockAfterTimerEnds, setLockAfterTimerEnds] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rejoinCode, setRejoinCode] = useState("");
  const [rejoinLoading, setRejoinLoading] = useState(false);

  const normalizedItems = useMemo(() => Math.max(MIN_ITEMS, Math.min(MAX_ITEMS, items)), [items]);

  function selectStudent() {
    void playClickSound();
    router.push("/student");
  }

  function unlockTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);

    if (teacherPassword.trim() !== TEACHER_PASSWORD) {
      setPasswordError("Incorrect password.");
      void playErrorSound();
      return;
    }

    setTeacherUnlocked(true);
    setPasswordError(null);
    void playSuccessSound();
  }

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const timerValue = timerMinutes.trim() ? Number(timerMinutes) : null;
      const payload = {
        numberOfItems: normalizedItems,
        timerMinutes: timerValue && timerValue > 0 ? timerValue : null,
        lockAfterTimerEnds,
      };

      const data = await fetchJson<{ room: Room }>("/api/rooms", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const teacherToken = generateTeacherToken();
      saveTeacherToken(data.room.room_code, teacherToken);
      await launchConfetti();
      await playSuccessSound();
      router.push(`/teacher/${data.room.room_code}?t=${teacherToken}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to create room.");
    } finally {
      setLoading(false);
    }
  }

  async function rejoinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setRejoinLoading(true);

    try {
      const normalizedCode = rejoinCode.trim().toUpperCase();

      if (!normalizedCode || normalizedCode.length !== 6) {
        setErrorMessage("Enter a valid 6-character room code.");
        await playErrorSound();
        return;
      }

      await fetchJson(`/api/rooms/${normalizedCode}`);

      const storedToken = localStorage.getItem(teacherStorageKey(normalizedCode));
      const teacherToken = storedToken ?? generateTeacherToken();
      saveTeacherToken(normalizedCode, teacherToken);

      await playSuccessSound();
      router.push(`/teacher/${normalizedCode}?t=${teacherToken}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to rejoin room.");
      await playErrorSound();
    } finally {
      setRejoinLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <main className="w-full max-w-3xl space-y-6 text-center">
        <Card className="animate-rise-in border-blue-100 bg-white/92">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-3xl font-extrabold tracking-tight text-slate-900">Role</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center">
            <div className="grid w-full max-w-xl grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setMode("teacher");
                  void playClickSound();
                }}
                className="rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-6 text-center transition hover:bg-blue-100/70"
              >
                <SquarePen className="animate-soft-pulse mx-auto h-10 w-10 text-blue-700" />
                <p className="mt-3 text-lg font-bold text-slate-900">Teacher</p>
              </button>

              <button
                type="button"
                onClick={selectStudent}
                className="rounded-xl border border-teal-100 bg-teal-50/60 px-4 py-6 text-center transition hover:bg-teal-100/80"
              >
                <GraduationCap className="animate-soft-pulse mx-auto h-10 w-10 text-teal-700" />
                <p className="mt-3 text-lg font-bold text-slate-900">Student</p>
              </button>
            </div>
          </CardContent>
        </Card>

        {mode === "teacher" && !teacherUnlocked && (
          <Card className="animate-rise-in border-blue-100 bg-white/92">
            <CardHeader className="items-center text-center">
              <CardTitle className="text-xl font-bold text-slate-900">Teacher Access</CardTitle>
              <CardDescription>Enter password to continue.</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <form className="w-full max-w-md space-y-4 text-center" onSubmit={unlockTeacher}>
                <div className="space-y-2 text-left">
                  <Label htmlFor="teacher-password">Password</Label>
                  <Input
                    id="teacher-password"
                    type="password"
                    value={teacherPassword}
                    onChange={(event) => setTeacherPassword(event.target.value)}
                    placeholder="Enter teacher password"
                  />
                </div>

                {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}

                <Button type="submit" className="w-full">
                  <LockKeyhole className="h-4 w-4" /> Unlock Teacher Controls
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {mode === "teacher" && teacherUnlocked && (
          <Card className="animate-rise-in border-blue-100 bg-white/92">
            <CardHeader className="items-center text-center">
              <CardTitle className="text-xl font-bold text-slate-900">Create Room</CardTitle>
              <CardDescription>Configure room settings before starting.</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <form className="w-full max-w-md space-y-4 text-center" onSubmit={createRoom}>
                <div className="space-y-2 text-left">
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

                <div className="space-y-2 text-left">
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
                  {loading ? "Creating Room..." : "Create Room"}
                </Button>
              </form>
            </CardContent>
            <CardContent className="pt-0">
              <div className="mx-auto w-full max-w-md">
                <div className="my-4 h-px w-full bg-blue-100" />
                <form className="space-y-3" onSubmit={rejoinRoom}>
                  <div className="space-y-2 text-left">
                    <Label htmlFor="rejoin-code">Rejoin Existing Room</Label>
                    <Input
                      id="rejoin-code"
                      placeholder="X8M4QK"
                      value={rejoinCode}
                      onChange={(event) => setRejoinCode(event.target.value.toUpperCase())}
                      maxLength={6}
                      required
                    />
                  </div>
                  <Button type="submit" variant="secondary" className="w-full" disabled={rejoinLoading}>
                    {rejoinLoading ? "Rejoining..." : "Rejoin Room"}
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {mode === "teacher" && (
        <FloatingBackButton
          onClick={() => {
            if (teacherUnlocked) {
              setTeacherUnlocked(false);
              setTeacherPassword("");
              setErrorMessage(null);
            } else {
              setMode(null);
              setTeacherPassword("");
              setPasswordError(null);
            }
            void playClickSound();
          }}
        />
      )}
    </div>
  );
}

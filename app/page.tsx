"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_ITEMS, MAX_ITEMS, MIN_ITEMS } from "@/lib/constants";
import { fetchJson } from "@/lib/api";
import { generateTeacherToken, saveTeacherToken } from "@/lib/teacher-access";
import type { Room } from "@/lib/types";

export default function Home() {
  const router = useRouter();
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
    <div className="relative min-h-screen overflow-hidden bg-[#efe9dd] px-4 py-8 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.55),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(0,0,0,0.04),transparent_35%),linear-gradient(180deg,#efe9dd_0%,#ece4d4_100%)]" />

      <main className="relative mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-zinc-400 bg-white/95">
          <CardHeader>
            <CardTitle className="text-3xl sm:text-4xl">Cause and Effect Activity</CardTitle>
            <CardDescription className="text-base">
              Create a room, invite students with a 6-character code, and monitor worksheets in realtime.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-zinc-300 bg-zinc-50 p-4">
              <p className="text-sm text-zinc-700">Teacher Flow</p>
              <p className="text-sm text-zinc-600">Create room &rarr; Start activity &rarr; Monitor live submissions &rarr; Present responses</p>
            </div>

            <div className="rounded-lg border border-zinc-300 bg-zinc-50 p-4">
              <p className="text-sm text-zinc-700">Student Flow</p>
              <p className="text-sm text-zinc-600">Join with name + room code &rarr; Fill worksheet &rarr; Submit</p>
            </div>

            <Link href="/student" className="inline-flex text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline">
              Go to Student Join Page
            </Link>
          </CardContent>
        </Card>

        <Card className="border-zinc-500 bg-white/95 shadow-lg">
          <CardHeader>
            <CardTitle>Create Room</CardTitle>
            <CardDescription>Set worksheet items and optional timer before starting.</CardDescription>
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

              <div className="flex items-center justify-between rounded-md border border-zinc-300 px-3 py-2">
                <Label htmlFor="lock-toggle">Lock after timer ends</Label>
                <Switch id="lock-toggle" checked={lockAfterTimerEnds} onCheckedChange={setLockAfterTimerEnds} />
              </div>

              {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating Room..." : "Start Activity"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

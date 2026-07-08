"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchJson } from "@/lib/api";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { playClickSound, playErrorSound, playSuccessSound } from "@/lib/sound";
import type { Student } from "@/lib/types";

export default function StudentJoinPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const normalizedCode = roomCode.trim().toUpperCase();
      const data = await fetchJson<{ student: Student }>(`/api/rooms/${normalizedCode}/students`, {
        method: "POST",
        body: JSON.stringify({ name: name.trim() }),
      });

      const supabase = getBrowserSupabaseClient();
      const joinChannel = supabase.channel(`room-events-${normalizedCode}`);
      joinChannel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void joinChannel.send({
            type: "broadcast",
            event: "student_joined",
            payload: { studentId: data.student.id, roomCode: normalizedCode },
          });

          window.setTimeout(() => {
            joinChannel.unsubscribe();
          }, 250);
        }
      });

      router.push(`/student/${data.student.id}`);
      await playSuccessSound();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to join room.");
      void playErrorSound();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="mx-auto flex w-full max-w-lg justify-center">
        <Card className="animate-rise-in border-blue-100 bg-white/90 shadow-lg">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-3xl font-extrabold tracking-tight text-slate-900">Join Classroom Activity</CardTitle>
            <CardDescription>Enter your name and the 6-character room code.</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <form className="w-full max-w-md space-y-4 text-center" onSubmit={onJoin}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  void playClickSound();
                  router.push("/");
                }}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>

              <div className="space-y-2 text-left">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="Your name"
                  value={name}
                  maxLength={40}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2 text-left">
                <Label htmlFor="room-code">Room Code</Label>
                <Input
                  id="room-code"
                  placeholder="X8M4QK"
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                  maxLength={6}
                  required
                />
              </div>

              {errorMessage && <p className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage}</p>}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Joining..." : "Join"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

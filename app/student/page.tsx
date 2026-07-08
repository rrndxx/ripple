"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchJson } from "@/lib/api";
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

      router.push(`/student/${data.student.id}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to join room.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f1e8] px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        <Card className="border-zinc-400 shadow-md">
          <CardHeader>
            <CardTitle className="text-3xl">Join Classroom Activity</CardTitle>
            <CardDescription>Enter your name and the 6-character room code.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onJoin}>
              <div className="space-y-2">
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

              <div className="space-y-2">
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

              {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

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

import { NextResponse } from "next/server";

import { getServerSupabaseClient } from "@/lib/supabase";

export async function GET(_: Request, context: RouteContext<"/api/rooms/[roomCode]">) {
  const { roomCode } = await context.params;
  const supabase = getServerSupabaseClient();

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
    .eq("room_code", roomCode.toUpperCase())
    .maybeSingle();

  if (roomError) {
    return NextResponse.json({ error: roomError.message }, { status: 400 });
  }

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  const { data: students, error: studentsError } = await supabase
    .from("students")
    .select("id, room_id, name, submitted, joined_at")
    .eq("room_id", room.id)
    .order("joined_at", { ascending: true });

  if (studentsError) {
    return NextResponse.json({ error: studentsError.message }, { status: 400 });
  }

  return NextResponse.json({ room, students: students ?? [] });
}

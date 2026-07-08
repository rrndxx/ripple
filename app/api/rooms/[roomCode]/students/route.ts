import { NextResponse } from "next/server";

import { MAX_NAME_LENGTH } from "@/lib/constants";
import { getServerSupabaseClient } from "@/lib/supabase";

type JoinRoomBody = {
  name?: string;
};

export async function POST(request: Request, context: RouteContext<"/api/rooms/[roomCode]/students">) {
  const body = (await request.json().catch(() => ({}))) as JoinRoomBody;
  const name = body.name?.trim();

  if (!name) {
    return NextResponse.json({ error: "Student name is required." }, { status: 400 });
  }

  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: `Name must be ${MAX_NAME_LENGTH} characters or less.` }, { status: 400 });
  }

  const { roomCode } = await context.params;
  const supabase = getServerSupabaseClient();

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, status")
    .eq("room_code", roomCode.toUpperCase())
    .maybeSingle();

  if (roomError) {
    return NextResponse.json({ error: roomError.message }, { status: 400 });
  }

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (room.status === "ended") {
    return NextResponse.json({ error: "This activity has ended." }, { status: 400 });
  }

  const { data: student, error: insertError } = await supabase
    .from("students")
    .insert({ room_id: room.id, name, submitted: false })
    .select("id, room_id, name, submitted, joined_at")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  return NextResponse.json({ student }, { status: 201 });
}

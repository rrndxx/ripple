import { NextResponse } from "next/server";

import { MAX_NAME_LENGTH } from "@/lib/constants";
import { getServerSupabaseClient } from "@/lib/supabase";

type JoinRoomBody = {
  name?: string;
};

export async function POST(request: Request, context: RouteContext<"/api/rooms/[roomCode]/students">) {
  const body = (await request.json().catch(() => ({}))) as JoinRoomBody;
  const name = body.name?.trim();
  const normalizedName = name?.toLocaleLowerCase();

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
    const { data: endedRoomStudents, error: endedRoomStudentsError } = await supabase
      .from("students")
      .select("id, room_id, name, submitted, joined_at")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (endedRoomStudentsError) {
      return NextResponse.json({ error: endedRoomStudentsError.message }, { status: 400 });
    }

    const existingEndedStudent = (endedRoomStudents ?? []).find(
      (student) => student.name.toLocaleLowerCase() === normalizedName,
    );

    if (existingEndedStudent) {
      return NextResponse.json({ student: existingEndedStudent, rejoined: true }, { status: 200 });
    }

    return NextResponse.json({ error: "This activity has ended." }, { status: 400 });
  }

  const { data: existingStudents, error: existingStudentsError } = await supabase
    .from("students")
    .select("id, room_id, name, submitted, joined_at")
    .eq("room_id", room.id)
    .order("joined_at", { ascending: true });

  if (existingStudentsError) {
    return NextResponse.json({ error: existingStudentsError.message }, { status: 400 });
  }

  const existingStudent = (existingStudents ?? []).find((student) => student.name.toLocaleLowerCase() === normalizedName);

  if (existingStudent) {
    return NextResponse.json({ student: existingStudent, rejoined: true }, { status: 200 });
  }

  const { data: student, error: insertError } = await supabase
    .from("students")
    .insert({ room_id: room.id, name, submitted: false })
    .select("id, room_id, name, submitted, joined_at")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: conflictedStudents, error: conflictedStudentsError } = await supabase
        .from("students")
        .select("id, room_id, name, submitted, joined_at")
        .eq("room_id", room.id)
        .order("joined_at", { ascending: true });

      if (conflictedStudentsError) {
        return NextResponse.json({ error: conflictedStudentsError.message }, { status: 400 });
      }

      const conflictedStudent = (conflictedStudents ?? []).find(
        (student) => student.name.toLocaleLowerCase() === normalizedName,
      );

      if (conflictedStudent) {
        return NextResponse.json({ student: conflictedStudent, rejoined: true }, { status: 200 });
      }
    }

    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  return NextResponse.json({ student }, { status: 201 });
}

import { NextResponse } from "next/server";

import { getServerSupabaseClient } from "@/lib/supabase";

export async function POST(_: Request, context: RouteContext<"/api/students/[studentId]/submit">) {
  const { studentId } = await context.params;
  const supabase = getServerSupabaseClient();

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, room_id, submitted")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError) {
    return NextResponse.json({ error: studentError.message }, { status: 400 });
  }

  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, status")
    .eq("id", student.room_id)
    .single();

  if (roomError) {
    return NextResponse.json({ error: roomError.message }, { status: 400 });
  }

  if (room.status === "ended") {
    return NextResponse.json({ error: "This activity has ended." }, { status: 403 });
  }

  if (!student.submitted) {
    const { error: updateError } = await supabase.from("students").update({ submitted: true }).eq("id", student.id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }
  }

  return NextResponse.json({ ok: true });
}

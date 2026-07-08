import { NextResponse } from "next/server";

import { getServerSupabaseClient } from "@/lib/supabase";

export async function GET(_: Request, context: RouteContext<"/api/students/[studentId]">) {
  const { studentId } = await context.params;
  const supabase = getServerSupabaseClient();

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, room_id, name, submitted, joined_at")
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
    .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
    .eq("id", student.room_id)
    .single();

  if (roomError) {
    return NextResponse.json({ error: roomError.message }, { status: 400 });
  }

  const { data: responses, error: responsesError } = await supabase
    .from("responses")
    .select("id, student_id, item_number, cause, effect, updated_at")
    .eq("student_id", student.id)
    .order("item_number", { ascending: true });

  if (responsesError) {
    return NextResponse.json({ error: responsesError.message }, { status: 400 });
  }

  return NextResponse.json({ room, student, responses: responses ?? [] });
}

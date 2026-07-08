import { NextResponse } from "next/server";

import type { CauseEffectItem } from "@/lib/types";
import { getServerSupabaseClient } from "@/lib/supabase";

type UpdateResponsesBody = {
  items?: CauseEffectItem[];
};

export async function PUT(request: Request, context: RouteContext<"/api/students/[studentId]/responses">) {
  const body = (await request.json().catch(() => ({}))) as UpdateResponsesBody;
  const items = body.items ?? [];

  if (!Array.isArray(items)) {
    return NextResponse.json({ error: "Invalid worksheet payload." }, { status: 400 });
  }

  const { studentId } = await context.params;
  const supabase = getServerSupabaseClient();

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, room_id")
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
    .select("id, locked, status")
    .eq("id", student.room_id)
    .single();

  if (roomError) {
    return NextResponse.json({ error: roomError.message }, { status: 400 });
  }

  if (room.locked || room.status === "ended") {
    return NextResponse.json({ error: "Activity is locked. Responses can no longer be edited." }, { status: 403 });
  }

  const cleanItems = items
    .filter((item) => Number.isInteger(item.itemNumber) && item.itemNumber > 0)
    .map((item) => ({
      student_id: student.id,
      item_number: item.itemNumber,
      cause: item.cause ?? "",
      effect: item.effect ?? "",
    }));

  if (!cleanItems.length) {
    return NextResponse.json({ ok: true });
  }

  const { error: upsertError } = await supabase.from("responses").upsert(cleanItems, {
    onConflict: "student_id,item_number",
  });

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

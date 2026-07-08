import { notFound } from "next/navigation";

import { StudentWorksheet } from "@/components/student/student-worksheet";
import { getServerSupabaseClient } from "@/lib/supabase";

export default async function StudentWorksheetPage(props: PageProps<"/student/[studentId]">) {
  const { studentId } = await props.params;

  const supabase = getServerSupabaseClient();

  const { data: student } = await supabase
    .from("students")
    .select("id, room_id, name, submitted, joined_at")
    .eq("id", studentId)
    .maybeSingle();

  if (!student) {
    notFound();
  }

  const { data: room } = await supabase
    .from("rooms")
    .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
    .eq("id", student.room_id)
    .maybeSingle();

  if (!room) {
    notFound();
  }

  const { data: responses } = await supabase
    .from("responses")
    .select("id, student_id, item_number, cause, effect, updated_at")
    .eq("student_id", student.id)
    .order("item_number", { ascending: true });

  return <StudentWorksheet initialRoom={room} initialStudent={student} initialResponses={responses ?? []} />;
}

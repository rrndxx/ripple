import { notFound } from "next/navigation";

import { TeacherDashboard } from "@/components/teacher/teacher-dashboard";
import { getServerSupabaseClient } from "@/lib/supabase";

export default async function TeacherRoomPage(props: PageProps<"/teacher/[roomCode]">) {
  const { roomCode } = await props.params;
  const supabase = getServerSupabaseClient();

  const { data: room } = await supabase
    .from("rooms")
    .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
    .eq("room_code", roomCode.toUpperCase())
    .maybeSingle();

  if (!room) {
    notFound();
  }

  const { data: students } = await supabase
    .from("students")
    .select("id, room_id, name, submitted, joined_at")
    .eq("room_id", room.id)
    .order("joined_at", { ascending: true });

  return <TeacherDashboard initialRoom={room} initialStudents={students ?? []} />;
}

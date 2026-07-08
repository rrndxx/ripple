import { NextResponse } from "next/server";

import { getServerSupabaseClient } from "@/lib/supabase";

type RoomStateBody = {
  locked?: boolean;
  status?: "active" | "ended";
};

export async function PATCH(request: Request, context: RouteContext<"/api/rooms/[roomCode]/state">) {
  const body = (await request.json().catch(() => ({}))) as RoomStateBody;
  const { roomCode } = await context.params;

  const updates: RoomStateBody = {};

  if (typeof body.locked === "boolean") {
    updates.locked = body.locked;
  }

  if (body.status === "active" || body.status === "ended") {
    updates.status = body.status;
  }

  if (!Object.keys(updates).length) {
    return NextResponse.json({ error: "No valid state updates provided." }, { status: 400 });
  }

  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from("rooms")
    .update(updates)
    .eq("room_code", roomCode.toUpperCase())
    .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (!data) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json({ room: data });
}

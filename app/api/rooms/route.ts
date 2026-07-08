import { NextResponse } from "next/server";

import { DEFAULT_ITEMS, MAX_ITEMS, MIN_ITEMS, ROOM_CODE_LENGTH } from "@/lib/constants";
import { generateRoomCode } from "@/lib/room-code";
import { getServerSupabaseClient } from "@/lib/supabase";

type CreateRoomBody = {
  numberOfItems?: number;
  timerMinutes?: number | null;
  lockAfterTimerEnds?: boolean;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as CreateRoomBody;

  const numberOfItems = Math.max(MIN_ITEMS, Math.min(MAX_ITEMS, body.numberOfItems ?? DEFAULT_ITEMS));
  const timerMinutes = body.timerMinutes && body.timerMinutes > 0 ? Math.floor(body.timerMinutes) : null;

  const supabase = getServerSupabaseClient();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roomCode = generateRoomCode(ROOM_CODE_LENGTH);

    const { data, error } = await supabase
      .from("rooms")
      .insert({
        room_code: roomCode,
        status: "active",
        number_of_items: numberOfItems,
        timer_minutes: timerMinutes,
        locked: false,
        lock_after_timer_ends: Boolean(body.lockAfterTimerEnds),
      })
      .select("id, room_code, status, number_of_items, timer_minutes, lock_after_timer_ends, locked, created_at")
      .single();

    if (!error) {
      return NextResponse.json({ room: data }, { status: 201 });
    }

    if (!error.message.toLowerCase().includes("duplicate")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  return NextResponse.json({ error: "Unable to create room code. Please try again." }, { status: 500 });
}

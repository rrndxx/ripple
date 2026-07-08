export type RoomStatus = "active" | "ended";

export type Room = {
  id: string;
  room_code: string;
  status: RoomStatus;
  number_of_items: number;
  timer_minutes: number | null;
  lock_after_timer_ends: boolean;
  locked: boolean;
  created_at: string;
};

export type Student = {
  id: string;
  room_id: string;
  name: string;
  submitted: boolean;
  joined_at: string;
};

export type ResponseRow = {
  id: string;
  student_id: string;
  item_number: number;
  cause: string;
  effect: string;
  updated_at: string;
};

export type RoomWithStudents = {
  room: Room;
  students: Student[];
};

export type StudentWorksheetPayload = {
  room: Room;
  student: Student;
  responses: ResponseRow[];
};

export type CauseEffectItem = {
  itemNumber: number;
  cause: string;
  effect: string;
};

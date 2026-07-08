create extension if not exists "pgcrypto";

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  status text not null default 'active' check (status in ('active', 'ended')),
  number_of_items integer not null check (number_of_items between 1 and 12),
  timer_minutes integer,
  lock_after_timer_ends boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null,
  submitted boolean not null default false,
  joined_at timestamptz not null default now()
);

create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  item_number integer not null check (item_number > 0),
  cause text not null default '',
  effect text not null default '',
  updated_at timestamptz not null default now(),
  unique (student_id, item_number)
);

create index if not exists students_room_id_idx on public.students(room_id);
create unique index if not exists students_room_id_name_ci_uniq on public.students(room_id, lower(name));
create index if not exists responses_student_id_idx on public.responses(student_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists responses_set_updated_at on public.responses;
create trigger responses_set_updated_at
before update on public.responses
for each row
execute function public.set_updated_at();

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.students;
alter publication supabase_realtime add table public.responses;

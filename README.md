# Cause and Effect Classroom

Realtime classroom web app for collecting cause and effect worksheet answers during reading activities.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui-style components
- Supabase
- Supabase Realtime

No authentication is used.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment file and fill in Supabase credentials:

```bash
cp .env.example .env.local
```

3. Run SQL schema in Supabase SQL editor:

- [supabase/schema.sql](supabase/schema.sql)

4. Start development server:

```bash
npm run dev
```

Open http://localhost:3000

## Database Tables

The app creates and uses these core tables:

- `rooms`
- `students`
- `responses`

Also included:

- `lock_after_timer_ends` field in `rooms` to support the timer lock toggle
- Realtime publication setup for all three tables

## Main Routes

- `/` teacher room creation
- `/teacher/[roomCode]` teacher dashboard
- `/teacher/[roomCode]/present` presentation mode
- `/student` student join page
- `/student/[studentId]` student worksheet

## Features

- 6-character room codes
- Lightweight teacher session key in URL + local storage (no auth)
- Configurable number of worksheet items
- Optional timer with lock behavior
- Live students/submission updates via Supabase Realtime
- Optional live typing indicator in teacher dashboard
- Paper-like worksheet UI with large cause/effect boxes
- Manual and random presentation controls
- Responsive layouts for desktop, tablet, and phone

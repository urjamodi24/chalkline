-- Chalkline 2E and 2F: quizzes, homework results, study journal, daily goals and streaks.
-- Safe to run more than once.

-- ---------- Quizzes are rooms too ----------

alter table public.rooms drop constraint if exists rooms_kind_check;
alter table public.rooms add constraint rooms_kind_check check (kind in ('board', 'deck', 'quiz'));

-- Deleting a deck or quiz also deletes its content ("deck-<id>" / "quiz-<id>" in room_states).
create or replace function public.delete_room_state() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.room_states
  where room_id = old.id
     or (old.kind in ('deck', 'quiz') and room_id = old.kind || '-' || old.id);
  return old;
end;
$$;

-- ---------- Quiz results ----------

create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quiz_id text not null,
  quiz_title text not null default '' check (char_length(quiz_title) <= 120),
  score numeric(6, 2) not null check (score >= 0),
  total int not null check (total >= 0 and score <= total),
  responses jsonb not null default '{}',
  mode text not null check (mode in ('homework', 'live')),
  due_at timestamptz,
  submitted_at timestamptz not null default now()
);

create index if not exists quiz_results_user_idx on public.quiz_results (user_id, submitted_at desc);
create index if not exists quiz_results_quiz_idx on public.quiz_results (quiz_id);

alter table public.quiz_results enable row level security;

drop policy if exists "students save their own results" on public.quiz_results;
create policy "students save their own results"
  on public.quiz_results for insert to authenticated
  with check (user_id = (select auth.uid()));
-- A student sees their own results; a tutor sees results for quizzes they own.
drop policy if exists "students and the quiz owner read results" on public.quiz_results;
create policy "students and the quiz owner read results"
  on public.quiz_results for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.rooms r
      where r.id = quiz_id and r.kind = 'quiz' and r.owner_id = (select auth.uid())
    )
  );

-- ---------- Study journal ----------

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The deck, board or quiz the session was about. Its owner (the tutor) can read the
  -- entry only once the student shares it.
  room_id text,
  learned text not null default '' check (char_length(learned) <= 2000),
  hard text not null default '' check (char_length(hard) <= 2000),
  next_steps text not null default '' check (char_length(next_steps) <= 2000),
  confidence int not null check (confidence between 1 and 5),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists journal_user_idx on public.journal_entries (user_id, created_at desc);

alter table public.journal_entries enable row level security;

drop policy if exists "students manage their own journal" on public.journal_entries;
create policy "students manage their own journal"
  on public.journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Private by default: the room's owner sees an entry only when it is shared.
drop policy if exists "tutors read entries shared with them" on public.journal_entries;
create policy "tutors read entries shared with them"
  on public.journal_entries for select to authenticated
  using (
    shared
    and exists (
      select 1 from public.rooms r where r.id = room_id and r.owner_id = (select auth.uid())
    )
  );

-- ---------- Daily goal and streaks ----------

alter table public.profiles
  add column if not exists daily_goal int not null default 20 check (daily_goal between 1 and 500),
  add column if not exists goal_unit text not null default 'cards' check (goal_unit in ('cards', 'minutes')),
  add column if not exists time_zone text not null default 'UTC' check (char_length(time_zone) <= 64);

-- One row per person per day, where "day" is the date in that person's own time zone.
create table if not exists public.daily_activity (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  cards int not null default 0 check (cards >= 0),
  seconds int not null default 0 check (seconds >= 0),
  primary key (user_id, day)
);

alter table public.daily_activity enable row level security;

drop policy if exists "people manage their own activity" on public.daily_activity;
create policy "people manage their own activity"
  on public.daily_activity for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Access for the API roles (see 0002) ----------

grant select, insert on public.quiz_results to authenticated;
grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert, update, delete on public.daily_activity to authenticated;
grant all on public.quiz_results, public.journal_entries, public.daily_activity to service_role;

-- Tell the API about the new tables straight away.
notify pgrst, 'reload schema';

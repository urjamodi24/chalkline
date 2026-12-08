-- Chalkline: tutors and students, and sharing journal entries with a tutor (issue #6).
-- Safe to run more than once.
--
-- A tutor has one invite link, /join/<code>. A signed-in student who opens it and accepts
-- becomes that tutor's student. From then on the student can share any journal entry with
-- that tutor, whatever it is about. Either of them can end the link, and the tutor then
-- stops seeing the student's entries.
--
-- Sharing with the owner of the deck, board or quiz (migration 0003) still works too.

-- ---------- Invite links ----------

create table if not exists public.tutor_invites (
  tutor_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{10,32}$'),
  created_at timestamptz not null default now()
);

alter table public.tutor_invites enable row level security;

drop policy if exists "tutors manage their own invite" on public.tutor_invites;
create policy "tutors manage their own invite"
  on public.tutor_invites for all to authenticated
  using (tutor_id = (select auth.uid())) with check (tutor_id = (select auth.uid()));

-- ---------- Tutors and their students ----------

create table if not exists public.tutor_students (
  tutor_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tutor_id, student_id),
  check (tutor_id <> student_id)
);

create index if not exists tutor_students_student_idx on public.tutor_students (student_id);

alter table public.tutor_students enable row level security;

-- Both sides can see and end the link. Links are only made by accept_tutor_invite below.
drop policy if exists "tutors and students see their links" on public.tutor_students;
create policy "tutors and students see their links"
  on public.tutor_students for select to authenticated
  using (tutor_id = (select auth.uid()) or student_id = (select auth.uid()));
drop policy if exists "tutors and students end their links" on public.tutor_students;
create policy "tutors and students end their links"
  on public.tutor_students for delete to authenticated
  using (tutor_id = (select auth.uid()) or student_id = (select auth.uid()));

-- Whose invite this is, so the join page can say "Join Ms Shah's students". Nothing else.
create or replace function public.tutor_invite_name(invite text) returns text
  language sql stable security definer set search_path = '' as $$
  select p.display_name
  from public.tutor_invites i join public.profiles p on p.id = i.tutor_id
  where i.code = invite;
$$;

-- Makes the signed-in person a student of the invite's tutor. Returns the tutor's id.
create or replace function public.accept_tutor_invite(invite text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  tutor uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  select tutor_id into tutor from public.tutor_invites where code = invite;
  if tutor is null then
    raise exception 'This invite link is not valid any more' using errcode = 'P0002';
  end if;
  if tutor = (select auth.uid()) then
    raise exception 'This is your own invite link' using errcode = '22023';
  end if;
  insert into public.tutor_students (tutor_id, student_id)
  values (tutor, (select auth.uid()))
  on conflict do nothing;
  return tutor;
end;
$$;

revoke all on function public.tutor_invite_name(text) from public;
revoke all on function public.accept_tutor_invite(text) from public;
grant execute on function public.tutor_invite_name(text) to anon, authenticated;
grant execute on function public.accept_tutor_invite(text) to authenticated;

-- ---------- Journal entries shared with a tutor ----------

alter table public.journal_entries
  add column if not exists shared_with uuid references auth.users (id) on delete set null;

create index if not exists journal_shared_with_idx
  on public.journal_entries (shared_with, created_at desc) where shared;

-- Students may only name one of their own tutors.
drop policy if exists "students manage their own journal" on public.journal_entries;
drop policy if exists "students read their own journal" on public.journal_entries;
drop policy if exists "students write their own journal" on public.journal_entries;
drop policy if exists "students change their own journal" on public.journal_entries;
drop policy if exists "students delete their own journal" on public.journal_entries;

create policy "students read their own journal"
  on public.journal_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy "students write their own journal"
  on public.journal_entries for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      shared_with is null
      or exists (
        select 1 from public.tutor_students t
        where t.tutor_id = shared_with and t.student_id = (select auth.uid())
      )
    )
  );
create policy "students change their own journal"
  on public.journal_entries for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      shared_with is null
      or exists (
        select 1 from public.tutor_students t
        where t.tutor_id = shared_with and t.student_id = (select auth.uid())
      )
    )
  );
create policy "students delete their own journal"
  on public.journal_entries for delete to authenticated
  using (user_id = (select auth.uid()));

-- A tutor reads an entry shared with them while the student is still theirs.
drop policy if exists "tutors read entries shared with them directly" on public.journal_entries;
create policy "tutors read entries shared with them directly"
  on public.journal_entries for select to authenticated
  using (
    shared
    and shared_with = (select auth.uid())
    and exists (
      select 1 from public.tutor_students t
      where t.tutor_id = (select auth.uid()) and t.student_id = user_id
    )
  );

-- ---------- "New shared entries" count for tutors ----------

alter table public.profiles add column if not exists journal_seen_at timestamptz;

-- ---------- Grants ----------

grant select, insert, update, delete on public.tutor_invites to authenticated;
grant select, delete on public.tutor_students to authenticated;
grant all on public.tutor_invites, public.tutor_students to service_role;

notify pgrst, 'reload schema';

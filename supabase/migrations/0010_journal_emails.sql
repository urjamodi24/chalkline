-- Chalkline: email tutors when students share journal entries with them (issue #6).
-- Safe to run more than once.
--
-- The sync server checks every 15 minutes and sends each tutor at most one email a day,
-- listing who shared new entries since the tutor last opened Progress or was last emailed.
-- Tutors can turn it off on Progress or with the link in the email.

alter table public.profiles
  add column if not exists journal_emails boolean not null default true,
  add column if not exists journal_emailed_at timestamptz;

-- Tutors due an email: one row per tutor, with how many new entries and from whom, and when
-- they were last emailed (so a failed send can be undone). The server stores `upto` as
-- journal_emailed_at once sent: entries newer than that, left for later by `quiet`, are then
-- still included in the next email.
-- An entry counts for a tutor in the same cases the tutor can read it (migrations 0003 and
-- 0008): shared about a deck, board or quiz the tutor owns, or shared with the tutor while
-- the student is still theirs.
--   quiet: leave entries this new for now (the tutor may be looking already)
--   gap:   least time between two emails to the same tutor
--   since: never email about entries older than this (so the first run does not dig up
--          everything shared before emails existed)
create or replace function public.journal_email_digests(
  quiet interval default '30 minutes',
  gap interval default '20 hours',
  since interval default '7 days'
) returns table (
  tutor_id uuid, tutor_name text, emailed_at timestamptz, upto timestamptz, entries bigint,
  students text[]
)
  language sql stable security definer set search_path = '' as $$
  with visible as (
    select e.id, e.user_id, e.created_at, r.owner_id as tutor_id
    from public.journal_entries e
    join public.rooms r on r.id = e.room_id
    where e.shared
    union
    select e.id, e.user_id, e.created_at, e.shared_with as tutor_id
    from public.journal_entries e
    join public.tutor_students t on t.tutor_id = e.shared_with and t.student_id = e.user_id
    where e.shared
  )
  select
    v.tutor_id,
    p.display_name,
    p.journal_emailed_at,
    now() - quiet,
    count(distinct v.id),
    array_agg(distinct coalesce(nullif(trim(s.display_name), ''), 'A student'))
  from visible v
  join public.profiles p on p.id = v.tutor_id
  left join public.profiles s on s.id = v.user_id
  where v.user_id <> v.tutor_id
    and p.journal_emails
    and (p.journal_emailed_at is null or p.journal_emailed_at < now() - gap)
    and v.created_at < now() - quiet
    and v.created_at > now() - since
    and v.created_at > greatest(
      coalesce(p.journal_seen_at, '-infinity'::timestamptz),
      coalesce(p.journal_emailed_at, '-infinity'::timestamptz)
    )
  group by v.tutor_id, p.display_name, p.journal_emailed_at;
$$;

revoke all on function public.journal_email_digests(interval, interval, interval) from public;
revoke all on function public.journal_email_digests(interval, interval, interval) from anon, authenticated;
grant execute on function public.journal_email_digests(interval, interval, interval) to service_role;

notify pgrst, 'reload schema';

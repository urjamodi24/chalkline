-- Chalkline: fixes from the December 2026 bug review. Safe to run more than once.
--
-- - Room keys: the browser that opens a room first gets a secret key; the sync server keeps
--   its hash here. Saving a room to an account now goes through the sync server and needs
--   that key, so nobody can take over a board someone else started.
-- - "People with the link can view": owners can stop others changing a board or deck.
-- - Quiz results are written only by the sync server, which does the marking, so students
--   cannot choose their own score. One homework result per student per quiz.
-- - Daily activity is added up on the server, so studying on two devices counts both.

-- ---------- Room keys ----------

alter table public.room_states add column if not exists creator_key_hash text;

-- ---------- View-only links ----------

alter table public.rooms add column if not exists link_access text not null default 'edit';
alter table public.rooms drop constraint if exists rooms_link_access_check;
alter table public.rooms
  add constraint rooms_link_access_check check (link_access in ('edit', 'view'));

-- ---------- Saving rooms goes through the sync server ----------

drop policy if exists "signed-in people create rooms they own" on public.rooms;
revoke insert on public.rooms from authenticated;

-- Owners may change only these columns: not the id (which could take over another room's
-- link) and not the owner.
revoke update on public.rooms from authenticated;
grant update (title, visibility, link_access, updated_at) on public.rooms to authenticated;

-- ---------- Quiz results come only from the sync server ----------

drop policy if exists "students save their own results" on public.quiz_results;
revoke insert on public.quiz_results from authenticated;

-- One homework result per student per quiz. Earlier extra attempts are removed, keeping the first.
delete from public.quiz_results r
using public.quiz_results first
where r.mode = 'homework'
  and first.mode = 'homework'
  and r.user_id = first.user_id
  and r.quiz_id = first.quiz_id
  and (r.submitted_at, r.id) > (first.submitted_at, first.id);

create unique index if not exists quiz_results_one_homework
  on public.quiz_results (user_id, quiz_id) where mode = 'homework';

-- ---------- Daily activity adds up ----------

-- Adds to today's numbers instead of overwriting them, so two devices never undo each other.
create or replace function public.log_activity(p_day date, p_cards int, p_seconds int)
  returns void
  language sql security invoker set search_path = '' as $$
  insert into public.daily_activity as a (user_id, day, cards, seconds)
  values (
    (select auth.uid()),
    p_day,
    least(greatest(coalesce(p_cards, 0), 0), 1000),
    least(greatest(coalesce(p_seconds, 0), 0), 86400)
  )
  on conflict (user_id, day) do update
    set cards = a.cards + excluded.cards,
        seconds = least(a.seconds + excluded.seconds, 86400);
$$;

revoke execute on function public.log_activity(date, int, int) from public, anon;
grant execute on function public.log_activity(date, int, int) to authenticated;

-- Tell the API about the changes straight away.
notify pgrst, 'reload schema';

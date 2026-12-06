-- Quiz results from guests, so tutors see every student's answers, not only signed-in ones.
--
-- A guest result has no user_id; it has the guest's browser id and the name they typed.
-- Only the sync server writes results (insert was revoked from students in 0004), and the
-- quiz owner reads them, so no new policies are needed: the existing select policy already
-- lets the owner of the quiz read every row for it.

alter table public.quiz_results alter column user_id drop not null;

alter table public.quiz_results
  add column if not exists guest_id text
    check (guest_id ~ '^[A-Za-z0-9_-]{6,40}$'),
  add column if not exists guest_name text
    check (char_length(guest_name) between 1 and 40);

-- Every result belongs to exactly one person: an account or a guest.
alter table public.quiz_results drop constraint if exists quiz_results_one_owner;
alter table public.quiz_results
  add constraint quiz_results_one_owner check ((user_id is null) <> (guest_id is null));

-- One homework hand-in per guest browser, like the one per account in 0004.
create unique index if not exists quiz_results_one_guest_homework
  on public.quiz_results (guest_id, quiz_id) where mode = 'homework' and guest_id is not null;

notify pgrst, 'reload schema';

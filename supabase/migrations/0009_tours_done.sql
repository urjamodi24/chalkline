-- Chalkline: remember which guided tours someone has seen (issue #8). Safe to run more than once.
--
-- The names of the tours this person finished or skipped ('board', 'deck', 'quiz'; see
-- apps/web/lib/tour.js), so a tour is shown once per person, not once per device.
-- People can already edit only their own profile (migration 0001).

alter table public.profiles
  add column if not exists tours_done text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_tours_done_check;
alter table public.profiles add constraint profiles_tours_done_check
  check (cardinality(tours_done) <= 20);

notify pgrst, 'reload schema';

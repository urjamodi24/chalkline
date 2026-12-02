-- Chalkline phase 2A: accounts, saved boards and decks, study progress.
--
-- A "room" is anything shared by link and synced by the sync server: a board or a deck.
-- The room's content (the Yjs document) lives in room_states, which only the sync
-- server can read or write (it uses the secret key, which skips row level security).
-- Everything else is protected by row level security (RLS), so the browser can talk
-- to the database directly and still only see what it is allowed to.

-- ---------- Profiles ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 32),
  color text not null default '#4f46e5',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are readable by signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "people edit their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Make a profile for every new account, named after the start of the email address.
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(split_part(coalesce(new.email, 'Guest'), '@', 1), 32));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Rooms (boards and decks) ----------

create table public.rooms (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  kind text not null check (kind in ('board', 'deck')),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  -- 'link': anyone with the link can open and edit it (guests too).
  -- 'private': only the owner and members can open it.
  visibility text not null default 'link' check (visibility in ('link', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.room_members (
  room_id text not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('editor')),
  added_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index room_members_user_idx on public.room_members (user_id);
create index rooms_owner_idx on public.rooms (owner_id);

-- Helper used by the policies. security definer so it can look at room_members
-- without the policies on room_members calling back into rooms (no recursion).
create function public.is_room_member(room text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.room_members m
    where m.room_id = room and m.user_id = (select auth.uid())
  );
$$;

alter table public.rooms enable row level security;

create policy "open rooms are visible; private ones only to owner and members"
  on public.rooms for select
  using (
    visibility = 'link'
    or owner_id = (select auth.uid())
    or public.is_room_member(id)
  );
create policy "signed-in people create rooms they own"
  on public.rooms for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "owners change their rooms"
  on public.rooms for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owners delete their rooms"
  on public.rooms for delete to authenticated
  using (owner_id = (select auth.uid()));

alter table public.room_members enable row level security;

create policy "members see the member list of their rooms"
  on public.room_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_room_member(room_id)
    or exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = (select auth.uid()))
  );
-- Opening an open room while signed in adds it to "My boards". Owners can add anyone.
create policy "join open rooms, or add people to your own"
  on public.room_members for insert to authenticated
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = room_id
        and (r.owner_id = (select auth.uid()) or (r.visibility = 'link' and user_id = (select auth.uid())))
    )
  );
create policy "leave a room, or remove people from your own"
  on public.room_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = (select auth.uid()))
  );

-- Lets a page tell "private board" apart from "new board" without revealing anything else.
create function public.room_visibility(room text) returns text
  language sql stable security definer set search_path = '' as $$
  select visibility from public.rooms where id = room;
$$;

-- ---------- Room content, written only by the sync server ----------

create table public.room_states (
  room_id text primary key check (room_id ~ '^[a-zA-Z0-9_-]{1,72}$'),
  -- The Yjs document, base64 encoded.
  state text not null,
  updated_at timestamptz not null default now()
);

-- RLS on with no policies: browsers can neither read nor write it.
alter table public.room_states enable row level security;

-- ---------- Flashcard study progress ----------

create table public.card_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id text not null,
  card_id text not null,
  -- SM-2 state: { reps, ease, interval, due, lapses }
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, deck_id, card_id)
);

alter table public.card_progress enable row level security;

create policy "people see only their own progress"
  on public.card_progress for select to authenticated using (user_id = (select auth.uid()));
create policy "people save only their own progress"
  on public.card_progress for insert to authenticated with check (user_id = (select auth.uid()));
create policy "people update only their own progress"
  on public.card_progress for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "people delete only their own progress"
  on public.card_progress for delete to authenticated using (user_id = (select auth.uid()));

-- Deleting a board or deck also deletes its content, so its link stops working.
create function public.delete_room_state() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.room_states
  where room_id = old.id or (old.kind = 'deck' and room_id = 'deck-' || old.id);
  return old;
end;
$$;

create trigger on_room_deleted
  after delete on public.rooms
  for each row execute function public.delete_room_state();

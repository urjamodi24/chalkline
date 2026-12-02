-- Newer Supabase projects do not give the API roles access to new tables automatically.
-- These grants say which roles may reach which tables at all; the row level security
-- policies in 0001 still decide which rows each person sees.
--   anon          = guests (publishable key, not signed in)
--   authenticated = signed-in people (publishable key + their session)
--   service_role  = the sync server (secret key; skips row level security)

grant usage on schema public to anon, authenticated, service_role;

grant select on public.rooms to anon, authenticated;
grant insert, update, delete on public.rooms to authenticated;

grant select, insert, delete on public.room_members to authenticated;

grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on public.card_progress to authenticated;

-- Room content is for the sync server only.
revoke all on public.room_states from anon, authenticated;

grant all on public.rooms, public.room_members, public.room_states, public.profiles,
  public.card_progress to service_role;

grant execute on function public.room_visibility(text) to anon, authenticated, service_role;
grant execute on function public.is_room_member(text) to anon, authenticated, service_role;

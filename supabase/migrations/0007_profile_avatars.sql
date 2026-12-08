-- Chalkline: profile pictures. Safe to run more than once.
--
-- profiles.avatar_url is either
-- - 'builtin:<id>', one of the drawn avatars in apps/web/lib/avatars.js, or
-- - the public URL of a photo the person uploaded to their own folder of the `media` bucket
--   (migration 0005): media/<user id>/avatar-<random>.webp, 256 x 256, under 200 KB.
-- null means "show the first letter of my name".
--
-- The browser checks every avatar before showing it (only drawn avatars and photos from this
-- project's `media` bucket are shown), so this column only needs a length limit and a rough
-- shape check. People can already edit only their own profile (migration 0001).

alter table public.profiles add column if not exists avatar_url text;

alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (
  avatar_url is null
  or (
    char_length(avatar_url) <= 500
    and (avatar_url ~ '^builtin:[a-z]{1,32}$' or avatar_url ~ '^https://')
  )
);

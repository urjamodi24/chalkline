-- Chalkline: pictures in quizzes and flashcards. Safe to run more than once.
--
-- Signed-in people upload pictures to the public Storage bucket `media`, each into a folder
-- named after their user id: media/<user id>/<random>.webp. The browser shrinks every
-- picture first (at most 1200 px, WebP or JPEG), so files are small.
--
-- - Anyone can view a picture by its URL (the bucket is public), because quizzes and decks
--   are shared by link, including with guests. Nobody can list the bucket.
-- - Signed-in people can add pictures only to their own folder, and delete only their own.
-- - Guests do not upload: their pictures are kept, small, inside the quiz or deck itself.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/webp', 'image/jpeg', 'image/png', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "people upload pictures to their own folder" on storage.objects;
create policy "people upload pictures to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "people delete their own pictures" on storage.objects;
create policy "people delete their own pictures"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

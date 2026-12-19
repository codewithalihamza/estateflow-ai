-- Run in Supabase SQL editor (Storage policies). Create private bucket first in Dashboard:
-- Storage → New bucket → inbox-attachments (public: off)

-- Service role used by NestJS API bypasses RLS; policies protect anon/authenticated direct access.

insert into storage.buckets (id, name, public)
values ('inbox-attachments', 'inbox-attachments', false)
on conflict (id) do update set public = false;

create policy "Staff read inbox attachments"
on storage.objects for select
to authenticated
using (bucket_id = 'inbox-attachments');
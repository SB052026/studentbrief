alter table public.pdf_downloads
  add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists pdf_downloads_user_id_created_at_idx
  on public.pdf_downloads (user_id, created_at desc);

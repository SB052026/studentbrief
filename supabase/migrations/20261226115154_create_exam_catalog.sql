create table if not exists public.exam_catalog (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.job_categories(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists exam_catalog_category_active_idx
  on public.exam_catalog (category_id, is_active, name);

alter table public.exam_catalog enable row level security;

revoke all on table public.exam_catalog from anon, authenticated;
grant select on table public.exam_catalog to anon;
grant select, insert, update, delete on table public.exam_catalog to authenticated;

create policy "Public can read active exams"
  on public.exam_catalog for select
  to anon, authenticated
  using (is_active = true);

create policy "Admins can manage exam catalog"
  on public.exam_catalog for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create or replace function public.set_exam_catalog_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_exam_catalog_updated_at() from public, anon, authenticated;
grant execute on function public.set_exam_catalog_updated_at() to service_role;

drop trigger if exists exam_catalog_set_updated_at on public.exam_catalog;
create trigger exam_catalog_set_updated_at
before update on public.exam_catalog
for each row execute function public.set_exam_catalog_updated_at();

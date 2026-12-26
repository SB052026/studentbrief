alter table public.exam_catalog
  drop constraint if exists exam_catalog_category_id_fkey;

alter table public.exam_catalog
  add constraint exam_catalog_category_id_fkey
  foreign key (category_id)
  references public.job_categories(id)
  on delete restrict;

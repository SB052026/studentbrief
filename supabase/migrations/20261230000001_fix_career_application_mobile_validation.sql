alter table public.career_applications drop constraint if exists career_applications_mobile_check;
alter table public.career_applications add constraint career_applications_mobile_check check (mobile ~ '^[+]?[0-9]{10,15}$');

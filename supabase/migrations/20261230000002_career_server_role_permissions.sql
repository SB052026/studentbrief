revoke all privileges on table public.career_settings from anon, authenticated;
revoke all privileges on table public.career_applications from anon, authenticated;
grant select, insert, update, delete on table public.career_settings to service_role;
grant select, insert, update, delete on table public.career_applications to service_role;
grant select, insert, update, delete on table public.careers to service_role;

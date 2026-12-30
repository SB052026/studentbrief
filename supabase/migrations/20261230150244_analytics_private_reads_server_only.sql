revoke select on public.feedback, public.pdf_downloads, public.user_activity
  from public, anon, authenticated;

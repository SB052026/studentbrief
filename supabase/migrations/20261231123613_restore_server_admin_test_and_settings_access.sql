grant select, insert, update, delete on table
  public.mock_tests,
  public.live_tests,
  public.mock_test_department_map,
  public.live_questions,
  public.live_test_schedule,
  public.site_settings,
  public.social_media_links,
  public.page_seo
to service_role;

grant select on table
  public.job_categories,
  public.mock_subjects,
  public.mock_topics,
  public.live_test_admissions
to service_role;

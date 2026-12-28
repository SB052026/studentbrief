drop policy if exists "Admins can manage result exam category mappings" on public.result_category_exam_category_map;
drop policy if exists result_category_exam_category_map_admin_insert on public.result_category_exam_category_map;
drop policy if exists result_category_exam_category_map_admin_update on public.result_category_exam_category_map;
drop policy if exists result_category_exam_category_map_admin_delete on public.result_category_exam_category_map;
create policy result_category_exam_category_map_admin_insert on public.result_category_exam_category_map for insert to authenticated with check ((select private.is_admin()));
create policy result_category_exam_category_map_admin_update on public.result_category_exam_category_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy result_category_exam_category_map_admin_delete on public.result_category_exam_category_map for delete to authenticated using ((select private.is_admin()));

drop policy if exists "Admins can manage admitcard exam category mappings" on public.admitcard_category_exam_category_map;
drop policy if exists admitcard_category_exam_category_map_admin_insert on public.admitcard_category_exam_category_map;
drop policy if exists admitcard_category_exam_category_map_admin_update on public.admitcard_category_exam_category_map;
drop policy if exists admitcard_category_exam_category_map_admin_delete on public.admitcard_category_exam_category_map;
create policy admitcard_category_exam_category_map_admin_insert on public.admitcard_category_exam_category_map for insert to authenticated with check ((select private.is_admin()));
create policy admitcard_category_exam_category_map_admin_update on public.admitcard_category_exam_category_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admitcard_category_exam_category_map_admin_delete on public.admitcard_category_exam_category_map for delete to authenticated using ((select private.is_admin()));

drop policy if exists "Admins can manage answerkey exam category mappings" on public.answerkey_category_exam_category_map;
drop policy if exists answerkey_category_exam_category_map_admin_insert on public.answerkey_category_exam_category_map;
drop policy if exists answerkey_category_exam_category_map_admin_update on public.answerkey_category_exam_category_map;
drop policy if exists answerkey_category_exam_category_map_admin_delete on public.answerkey_category_exam_category_map;
create policy answerkey_category_exam_category_map_admin_insert on public.answerkey_category_exam_category_map for insert to authenticated with check ((select private.is_admin()));
create policy answerkey_category_exam_category_map_admin_update on public.answerkey_category_exam_category_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy answerkey_category_exam_category_map_admin_delete on public.answerkey_category_exam_category_map for delete to authenticated using ((select private.is_admin()));

drop policy if exists "syllabus_department_map_admin_manage" on public.syllabus_department_map;
drop policy if exists syllabus_department_map_admin_insert on public.syllabus_department_map;
drop policy if exists syllabus_department_map_admin_update on public.syllabus_department_map;
drop policy if exists syllabus_department_map_admin_delete on public.syllabus_department_map;
create policy syllabus_department_map_admin_insert on public.syllabus_department_map for insert to authenticated with check ((select private.is_admin()));
create policy syllabus_department_map_admin_update on public.syllabus_department_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy syllabus_department_map_admin_delete on public.syllabus_department_map for delete to authenticated using ((select private.is_admin()));

drop policy if exists "pyp_department_map_admin_manage" on public.pyp_department_map;
drop policy if exists pyp_department_map_admin_insert on public.pyp_department_map;
drop policy if exists pyp_department_map_admin_update on public.pyp_department_map;
drop policy if exists pyp_department_map_admin_delete on public.pyp_department_map;
create policy pyp_department_map_admin_insert on public.pyp_department_map for insert to authenticated with check ((select private.is_admin()));
create policy pyp_department_map_admin_update on public.pyp_department_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy pyp_department_map_admin_delete on public.pyp_department_map for delete to authenticated using ((select private.is_admin()));

drop policy if exists "mock_test_department_map_admin_manage" on public.mock_test_department_map;
drop policy if exists mock_test_department_map_admin_insert on public.mock_test_department_map;
drop policy if exists mock_test_department_map_admin_update on public.mock_test_department_map;
drop policy if exists mock_test_department_map_admin_delete on public.mock_test_department_map;
create policy mock_test_department_map_admin_insert on public.mock_test_department_map for insert to authenticated with check ((select private.is_admin()));
create policy mock_test_department_map_admin_update on public.mock_test_department_map for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy mock_test_department_map_admin_delete on public.mock_test_department_map for delete to authenticated using ((select private.is_admin()));


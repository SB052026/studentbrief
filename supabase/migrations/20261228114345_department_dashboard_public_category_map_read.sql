grant select on public.result_category_exam_category_map, public.admitcard_category_exam_category_map, public.answerkey_category_exam_category_map to anon, authenticated;

drop policy if exists result_category_exam_category_map_public_read on public.result_category_exam_category_map;
create policy result_category_exam_category_map_public_read
  on public.result_category_exam_category_map for select to anon, authenticated using (true);

drop policy if exists admitcard_category_exam_category_map_public_read on public.admitcard_category_exam_category_map;
create policy admitcard_category_exam_category_map_public_read
  on public.admitcard_category_exam_category_map for select to anon, authenticated using (true);

drop policy if exists answerkey_category_exam_category_map_public_read on public.answerkey_category_exam_category_map;
create policy answerkey_category_exam_category_map_public_read
  on public.answerkey_category_exam_category_map for select to anon, authenticated using (true);

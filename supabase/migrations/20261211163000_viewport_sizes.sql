-- Extra viewport names, including a 320–768 wide capture at 700px tall.

alter table public.visual_comparisons
  add column if not exists fluid_width integer;

alter table public.visual_comparisons
  drop constraint if exists visual_comparisons_viewports_check;

alter table public.visual_comparisons
  add constraint visual_comparisons_viewports_check check (
    cardinality(viewports) between 1 and 10
    and viewports <@ array[
      'w1920', 'w1600', 'desktop', 'w1400', 'w1366', 'w1280', 'w1024', 'tablet', 'mobile', 'fluid700'
    ]::text[]
    and (not ('fluid700' = any(viewports)) or fluid_width between 320 and 768)
  );

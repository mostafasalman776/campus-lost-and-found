-- The form only allows today or earlier. Align the database constraint so
-- direct API clients cannot store tomorrow-dated posts.

alter table public.found_items drop constraint if exists found_items_date_check;
alter table public.found_items
  add constraint found_items_date_check check (date_found <= current_date);

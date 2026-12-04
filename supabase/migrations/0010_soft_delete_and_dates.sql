-- Deleting a post keeps its conversations: posts are flagged instead of removed.
alter table public.found_items drop constraint if exists found_items_status_check;
alter table public.found_items
  add constraint found_items_status_check check (status in ('Active', 'Returned', 'Deleted'));

-- Chat participants must still see the post after it is returned or deleted.
drop policy if exists "found_items_select_visible" on public.found_items;
create policy "found_items_select_visible" on public.found_items
  for select to authenticated using (
    status = 'Active'
    or user_id = (select auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.found_item_id = found_items.id
        and (select auth.uid()) in (c.student_id, c.finder_id)
    )
  );

-- current_date is UTC; users east of UTC reach "today" a few hours earlier.
alter table public.found_items drop constraint if exists found_items_date_check;
alter table public.found_items
  add constraint found_items_date_check check (date_found <= current_date + 1);

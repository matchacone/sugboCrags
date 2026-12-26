-- Closes three gaps found while testing row-level security (docs/social-schema.md §4).

-- 1. A follow that involves a private account (as follower or followed) is visible only to the
--    two people in it and to that private account's approved followers. If both sides are
--    private, the viewer must be approved by both.
--    This relies on profiles_select showing private profiles: if that policy ever hides them,
--    the "not exists" below would find nothing and let the follow through.
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows
  for select to authenticated
  using (
    follower_id = (select auth.uid())
    or following_id = (select auth.uid())
    or (
      status = 'accepted'
      and not private.is_blocked(follower_id)
      and not private.is_blocked(following_id)
      and not exists (
        select 1 from public.profiles p
        where p.id in (follower_id, following_id)
          and p.is_private_account
          and not private.is_accepted_follower(p.id)
      )
    )
  );

-- 2. A report cannot be filed as already reviewed or resolved.
drop policy if exists content_reports_insert on public.content_reports;
create policy content_reports_insert on public.content_reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');

-- 3. TRUNCATE skips row-level security, so app users must not hold it.
revoke truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate on tables from anon, authenticated;

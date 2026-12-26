-- Report and block, and limits on what other climbers can make a reader load
-- (docs/social-schema.md §1.1, phase 4a).

alter table public.content_reports alter column id set default gen_random_uuid();

-- Blocking hides each profile from the other, so the blocker needs this to see whom to unblock.
-- A climber who has also blocked the caller gives no name: blocking them back must not reveal it.
create or replace function public.blocked_climbers()
returns table (id uuid, handle text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    case when r.blocker_id is null then p.handle::text end,
    case when r.blocker_id is null then p.display_name::text end
  from public.user_blocks b
  join public.profiles p on p.id = b.blocked_id
  left join public.user_blocks r on r.blocker_id = b.blocked_id and r.blocked_id = b.blocker_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;

revoke execute on function public.blocked_climbers() from public, anon;
grant execute on function public.blocked_climbers() to authenticated;

-- The feed is ordered by times the author's phone sends, so none may be in the future.
create or replace function private.bound_activity_times()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := least(new.created_at, now());
  -- A day ahead covers time zones.
  new.occurred_on := least(new.occurred_on, current_date + 1);
  return new;
end;
$$;

drop trigger if exists bound_activity_times on public.activities;
create trigger bound_activity_times
  before insert or update on public.activities
  for each row execute function private.bound_activity_times();

alter table public.activities
  drop constraint if exists chk_activities_short_fields,
  add constraint chk_activities_short_fields check (
    cardinality(gym_disciplines) <= 3
    and coalesce(char_length(region), 0) <= 60
    and coalesce(char_length(place_id), 0) <= 80
  );

alter table public.profiles
  drop constraint if exists chk_profiles_home_lengths,
  add constraint chk_profiles_home_lengths check (
    coalesce(char_length(home_region), 0) <= 60
    and coalesce(char_length(home_gym_id), 0) <= 80
    and coalesce(char_length(home_crag_id), 0) <= 80
  );

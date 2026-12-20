-- SugboCrags Social Logbook Schema Hardening (PR #34 review fixes)
-- Closes RLS authorization gaps, binds activity kind to FK, protects trigger-managed counters,
-- handles signup handle collisions, adds updated_at triggers, and adds covering block index.

-- =============================================================================
-- 1. Additional Private Ownership Helpers (non-exposed schema, search_path locked)
-- =============================================================================

create or replace function private.owns_climb(target_climb_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.climbs c
    where c.id = target_climb_id
      and c.user_id = (select auth.uid())
  );
$$;

create or replace function private.owns_outdoor_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.outdoor_sessions s
    where s.id = target_session_id
      and s.user_id = (select auth.uid())
  );
$$;

create or replace function private.owns_climb_log(target_log_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.climb_logs l
    where l.id = target_log_id
      and l.user_id = (select auth.uid())
  );
$$;

create or replace function private.owns_gym_session(target_gym_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gym_sessions g
    where g.id = target_gym_session_id
      and g.user_id = (select auth.uid())
  );
$$;

revoke execute on function private.owns_climb(uuid) from public, anon, authenticated;
revoke execute on function private.owns_outdoor_session(uuid) from public, anon, authenticated;
revoke execute on function private.owns_climb_log(uuid) from public, anon, authenticated;
revoke execute on function private.owns_gym_session(uuid) from public, anon, authenticated;

grant execute on function private.owns_climb(uuid) to authenticated;
grant execute on function private.owns_outdoor_session(uuid) to authenticated;
grant execute on function private.owns_climb_log(uuid) to authenticated;
grant execute on function private.owns_gym_session(uuid) to authenticated;

-- =============================================================================
-- 2. Structural Constraints, Covering Index & Hardened Triggers
-- =============================================================================

alter table public.activities
  drop constraint if exists chk_activities_kind_fk,
  add constraint chk_activities_kind_fk check (
    (kind = 'outdoor_session' and outdoor_session_id is not null and climb_log_id is null and gym_session_id is null)
    or (kind = 'outdoor_send' and climb_log_id is not null and outdoor_session_id is null and gym_session_id is null)
    or (kind = 'gym_session' and gym_session_id is not null and outdoor_session_id is null and climb_log_id is null)
  );

drop index if exists public.idx_user_blocks_blocked;
create index idx_user_blocks_blocked_blocker on public.user_blocks (blocked_id, blocker_id);

-- Collision-safe signup profile hook (12 hex chars + retry suffix on handle conflict)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_handle text := 'climber_' || left(replace(new.id::text, '-', ''), 12);
  candidate text := base_handle;
  attempt integer := 0;
begin
  loop
    begin
      insert into public.profiles (id, handle, display_name)
      values (new.id, candidate, 'Climber')
      on conflict (id) do nothing;
      exit;
    exception when unique_violation then
      attempt := attempt + 1;
      if attempt > 10 then
        raise;
      end if;
      candidate := left(base_handle, 20) || '_' || attempt::text;
    end;
  end loop;
  return new;
end;
$$;

-- Automatic updated_at maintenance for server-timestamped tables
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_activity_comments_updated_at on public.activity_comments;
create trigger trg_activity_comments_updated_at
  before update on public.activity_comments
  for each row execute function private.set_updated_at();

-- Prevent authenticated clients from spoofing or clobbering trigger-managed counters
create or replace function private.protect_activity_counters()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.kudos_count := 0;
      new.comments_count := 0;
    elsif tg_op = 'UPDATE' then
      new.kudos_count := old.kudos_count;
      new.comments_count := old.comments_count;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_activities_protect_counters on public.activities;
create trigger trg_activities_protect_counters
  before insert or update on public.activities
  for each row execute function private.protect_activity_counters();

-- =============================================================================
-- 3. Hardened Grants & Row-Level Security Policies
-- =============================================================================

-- profiles: deletion must go through delete-account Edge Function (prevents orphaned auth.users)
drop policy if exists profiles_delete on public.profiles;
revoke delete on public.profiles from authenticated;

-- follows: enforce pending status for private accounts; only following_id may update status
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows
  for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and not private.is_blocked(following_id)
    and (
      status = 'pending'
      or exists (
        select 1
        from public.profiles p
        where p.id = following_id
          and not p.is_private_account
      )
    )
  );

revoke update on public.follows from authenticated;
grant update (status) on public.follows to authenticated;

drop policy if exists follows_update on public.follows;
create policy follows_update on public.follows
  for update to authenticated
  using (following_id = (select auth.uid()))
  with check (following_id = (select auth.uid()));

-- climb_logs: verify referenced climb_id and optional session_id belong to caller
drop policy if exists climb_logs_insert on public.climb_logs;
create policy climb_logs_insert on public.climb_logs
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.owns_climb(climb_id)
    and (session_id is null or private.owns_outdoor_session(session_id))
  );

drop policy if exists climb_logs_update on public.climb_logs;
create policy climb_logs_update on public.climb_logs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and private.owns_climb(climb_id)
    and (session_id is null or private.owns_outdoor_session(session_id))
  );

-- project_marks: verify referenced climb_id belongs to caller
drop policy if exists project_marks_insert on public.project_marks;
create policy project_marks_insert on public.project_marks
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.owns_climb(climb_id)
  );

drop policy if exists project_marks_update on public.project_marks;
create policy project_marks_update on public.project_marks
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and private.owns_climb(climb_id)
  );

-- activities: verify referenced session/log/gym_session belongs to caller
drop policy if exists activities_insert on public.activities;
create policy activities_insert on public.activities
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (outdoor_session_id is null or private.owns_outdoor_session(outdoor_session_id))
    and (climb_log_id is null or private.owns_climb_log(climb_log_id))
    and (gym_session_id is null or private.owns_gym_session(gym_session_id))
  );

drop policy if exists activities_update on public.activities;
create policy activities_update on public.activities
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and (outdoor_session_id is null or private.owns_outdoor_session(outdoor_session_id))
    and (climb_log_id is null or private.owns_climb_log(climb_log_id))
    and (gym_session_id is null or private.owns_gym_session(gym_session_id))
  );

-- activity_photos: only the activity's author may insert or update photo rows
drop policy if exists activity_photos_insert on public.activity_photos;
create policy activity_photos_insert on public.activity_photos
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and private.is_activity_author(activity_id)
  );

drop policy if exists activity_photos_update on public.activity_photos;
create policy activity_photos_update on public.activity_photos
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and private.is_activity_author(activity_id)
  );

-- activity_comments: allow author to view own soft-deleted rows so UPDATE deleted_at succeeds,
-- and restrict UPDATE columns so activity_id / author_id cannot be reassigned
drop policy if exists activity_comments_select on public.activity_comments;
create policy activity_comments_select on public.activity_comments
  for select to authenticated
  using (
    (select auth.uid()) = author_id
    or (
      deleted_at is null
      and private.can_view_activity(activity_id)
      and not private.is_blocked(author_id)
    )
  );

revoke update on public.activity_comments from authenticated;
grant update (body, updated_at, deleted_at) on public.activity_comments to authenticated;

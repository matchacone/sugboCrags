-- SugboCrags Social Logbook Schema (docs/social-schema.md)
-- Production-hardened Postgres/Supabase migration with RLS, private helper schema,
-- count triggers, auth signup profile hook, and activity-photos Storage bucket policies.

create schema if not exists private;

-- =============================================================================
-- 1. Core Tables
-- =============================================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 50),
  bio text check (bio is null or char_length(bio) <= 240),
  home_region text,
  home_gym_id text,
  avatar_url text,
  preferred_grade_system text not null default 'FR' check (preferred_grade_system in ('FR', 'YDS', 'UIAA', 'AUS')),
  is_private_account boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted' check (status in ('accepted', 'pending')),
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index idx_follows_following on public.follows (following_id, status);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index idx_user_blocks_blocked on public.user_blocks (blocked_id);

create table public.content_reports (
  id uuid primary key,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('activity', 'comment', 'profile')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'misleading', 'other')),
  details text check (details is null or char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index idx_content_reports_reporter on public.content_reports (reporter_id, created_at desc);

create table public.outdoor_sessions (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  crag_id text not null,
  crag_name text not null,
  region text not null,
  date_iso date not null,
  duration_minutes integer check (duration_minutes is null or (duration_minutes >= 1 and duration_minutes <= 1440)),
  title text check (title is null or char_length(trim(title)) <= 80),
  notes text,
  visibility text not null default 'followers' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create index idx_outdoor_sessions_user_date
  on public.outdoor_sessions (user_id, date_iso desc)
  where deleted_at is null;

create table public.climbs (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  crag_id text,
  crag_name text,
  region text,
  route_id text,
  name text,
  grade_text text,
  discipline text check (discipline is null or discipline in ('sport', 'multipitch', 'bouldering', 'trad', 'dws')),
  matched_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create index idx_climbs_user on public.climbs (user_id) where deleted_at is null;

create table public.climb_logs (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  climb_id uuid not null references public.climbs(id) on delete cascade,
  session_id uuid references public.outdoor_sessions(id) on delete set null,
  date_iso date,
  outcome text check (outcome is null or outcome in ('sent', 'attempted')),
  tries integer check (tries is null or tries >= 1),
  send_style text check (send_style is null or send_style in ('onsight', 'flash', 'redpoint', 'pinkpoint', 'toprope')),
  pitch_label text,
  stars smallint check (stars is null or stars between 1 and 5),
  perceived_grade_fr text,
  notes text,
  visibility text not null default 'followers' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  check ((session_id is not null) <> (date_iso is not null))
);

create index idx_climb_logs_user on public.climb_logs (user_id, created_at desc) where deleted_at is null;
create index idx_climb_logs_climb on public.climb_logs (climb_id) where deleted_at is null;
create index idx_climb_logs_session on public.climb_logs (session_id) where deleted_at is null;

create table public.project_marks (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  climb_id uuid not null references public.climbs(id) on delete cascade,
  date_iso date not null,
  pitch_label text,
  stars smallint check (stars is null or stars between 1 and 5),
  perceived_grade_fr text,
  notes text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create index idx_project_marks_user on public.project_marks (user_id) where deleted_at is null;
create index idx_project_marks_climb on public.project_marks (climb_id) where deleted_at is null;

create table public.gym_sessions (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  gym_id text,
  gym_name text not null check (char_length(trim(gym_name)) between 1 and 80),
  city text,
  region text,
  date_iso date not null,
  duration_minutes integer not null check (duration_minutes >= 1 and duration_minutes <= 1440),
  focus text not null check (focus in ('training', 'hard-climbing', 'projecting')),
  disciplines text[] not null default '{}',
  notes text,
  visibility text not null default 'followers' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create index idx_gym_sessions_user_date
  on public.gym_sessions (user_id, date_iso desc)
  where deleted_at is null;

create table public.activities (
  id uuid primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('outdoor_session', 'outdoor_send', 'gym_session')),
  outdoor_session_id uuid unique references public.outdoor_sessions(id) on delete cascade,
  climb_log_id uuid unique references public.climb_logs(id) on delete cascade,
  gym_session_id uuid unique references public.gym_sessions(id) on delete cascade,
  visibility text not null default 'followers' check (visibility in ('public', 'followers', 'private')),
  occurred_on date not null,
  duration_minutes integer,
  place_id text,
  place_name text not null,
  region text,
  title text,
  summary_text text,
  kudos_count integer not null default 0 check (kudos_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  check (
    (case when outdoor_session_id is not null then 1 else 0 end) +
    (case when climb_log_id is not null then 1 else 0 end) +
    (case when gym_session_id is not null then 1 else 0 end) = 1
  )
);

create index idx_activities_feed
  on public.activities (occurred_on desc, created_at desc, id desc)
  where deleted_at is null;
create index idx_activities_author
  on public.activities (author_id, occurred_on desc, created_at desc)
  where deleted_at is null;

create table public.activity_photos (
  id uuid primary key,
  activity_id uuid not null references public.activities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  caption text check (caption is null or char_length(caption) <= 140),
  sort_order smallint not null default 0 check (sort_order between 0 and 4),
  created_at timestamptz not null default now()
);

create index idx_activity_photos_activity on public.activity_photos (activity_id, sort_order);
create index idx_activity_photos_author on public.activity_photos (author_id);

create table public.activity_kudos (
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);

create index idx_activity_kudos_user on public.activity_kudos (user_id);

create table public.activity_comments (
  id uuid primary key,
  activity_id uuid not null references public.activities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_activity_comments_activity
  on public.activity_comments (activity_id, created_at asc)
  where deleted_at is null;
create index idx_activity_comments_author on public.activity_comments (author_id);

-- =============================================================================
-- 2. Private RLS Helpers (non-exposed schema, search_path locked)
-- =============================================================================

create or replace function private.is_blocked(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = other_user)
       or (b.blocker_id = other_user and b.blocked_id = (select auth.uid()))
  );
$$;

create or replace function private.is_accepted_follower(target_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.follows f
    where f.follower_id = (select auth.uid())
      and f.following_id = target_user
      and f.status = 'accepted'
  );
$$;

create or replace function private.can_view_owner_content(
  owner_id uuid,
  row_visibility text,
  row_deleted_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) = owner_id
    or (
      row_deleted_at is null
      and not private.is_blocked(owner_id)
      and (
        (
          row_visibility = 'public'
          and exists (
            select 1
            from public.profiles p
            where p.id = owner_id
              and (not p.is_private_account or private.is_accepted_follower(owner_id))
          )
        )
        or (
          row_visibility = 'followers'
          and private.is_accepted_follower(owner_id)
        )
      )
    );
$$;

create or replace function private.can_view_activity(target_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities a
    where a.id = target_activity_id
      and private.can_view_owner_content(a.author_id, a.visibility, a.deleted_at)
  );
$$;

create or replace function private.is_activity_author(target_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities a
    where a.id = target_activity_id
      and a.author_id = (select auth.uid())
  );
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_blocked(uuid) to authenticated;
grant execute on function private.is_accepted_follower(uuid) to authenticated;
grant execute on function private.can_view_owner_content(uuid, text, timestamptz) to authenticated;
grant execute on function private.can_view_activity(uuid) to authenticated;
grant execute on function private.is_activity_author(uuid) to authenticated;

-- =============================================================================
-- 3. Triggers (Profile on signup, updated_at, kudos & comment counters)
-- =============================================================================

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_handle text;
begin
  base_handle := 'climber_' || left(replace(new.id::text, '-', ''), 8);
  insert into public.profiles (id, handle, display_name)
  values (new.id, base_handle, 'Climber')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.sync_activity_kudos_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.activities set kudos_count = kudos_count + 1 where id = new.activity_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.activities set kudos_count = greatest(0, kudos_count - 1) where id = old.activity_id;
    return old;
  end if;
  return null;
end;
$$;

create trigger trg_activity_kudos_count
  after insert or delete on public.activity_kudos
  for each row execute function private.sync_activity_kudos_count();

create or replace function private.sync_activity_comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid := coalesce(new.activity_id, old.activity_id);
begin
  update public.activities
  set comments_count = (
    select count(*)::integer
    from public.activity_comments c
    where c.activity_id = target_id and c.deleted_at is null
  )
  where id = target_id;
  return coalesce(new, old);
end;
$$;

create trigger trg_activity_comments_count
  after insert or update of deleted_at or delete on public.activity_comments
  for each row execute function private.sync_activity_comments_count();

-- =============================================================================
-- 4. Grants & Row-Level Security
-- =============================================================================

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.user_blocks enable row level security;
alter table public.content_reports enable row level security;
alter table public.outdoor_sessions enable row level security;
alter table public.climbs enable row level security;
alter table public.climb_logs enable row level security;
alter table public.project_marks enable row level security;
alter table public.gym_sessions enable row level security;
alter table public.activities enable row level security;
alter table public.activity_photos enable row level security;
alter table public.activity_kudos enable row level security;
alter table public.activity_comments enable row level security;

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or not private.is_blocked(id));

create policy profiles_insert on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy profiles_delete on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- follows
create policy follows_select on public.follows
  for select to authenticated
  using (
    follower_id = (select auth.uid())
    or following_id = (select auth.uid())
    or (status = 'accepted' and not private.is_blocked(follower_id) and not private.is_blocked(following_id))
  );

create policy follows_insert on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()) and not private.is_blocked(following_id));

create policy follows_update on public.follows
  for update to authenticated
  using (follower_id = (select auth.uid()) or following_id = (select auth.uid()))
  with check (follower_id = (select auth.uid()) or following_id = (select auth.uid()));

create policy follows_delete on public.follows
  for delete to authenticated
  using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));

-- user_blocks
create policy user_blocks_select on public.user_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));

create policy user_blocks_insert on public.user_blocks
  for insert to authenticated
  with check (blocker_id = (select auth.uid()));

create policy user_blocks_delete on public.user_blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- content_reports (reporter can read/insert own; moderation handled via service role)
revoke update, delete on public.content_reports from authenticated;

create policy content_reports_select on public.content_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));

create policy content_reports_insert on public.content_reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- outdoor_sessions
create policy outdoor_sessions_select on public.outdoor_sessions
  for select to authenticated
  using (private.can_view_owner_content(user_id, visibility, deleted_at));

create policy outdoor_sessions_insert on public.outdoor_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy outdoor_sessions_update on public.outdoor_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy outdoor_sessions_delete on public.outdoor_sessions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- climbs (private to owner unless exposed via activity envelope)
create policy climbs_select on public.climbs
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy climbs_insert on public.climbs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy climbs_update on public.climbs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy climbs_delete on public.climbs
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- climb_logs
create policy climb_logs_select on public.climb_logs
  for select to authenticated
  using (private.can_view_owner_content(user_id, visibility, deleted_at));

create policy climb_logs_insert on public.climb_logs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy climb_logs_update on public.climb_logs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy climb_logs_delete on public.climb_logs
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- project_marks (strictly private to owner)
create policy project_marks_select on public.project_marks
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy project_marks_insert on public.project_marks
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy project_marks_update on public.project_marks
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy project_marks_delete on public.project_marks
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- gym_sessions (strictly separate from outdoor routes/ticks)
create policy gym_sessions_select on public.gym_sessions
  for select to authenticated
  using (private.can_view_owner_content(user_id, visibility, deleted_at));

create policy gym_sessions_insert on public.gym_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy gym_sessions_update on public.gym_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy gym_sessions_delete on public.gym_sessions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- activities
create policy activities_select on public.activities
  for select to authenticated
  using (private.can_view_owner_content(author_id, visibility, deleted_at));

create policy activities_insert on public.activities
  for insert to authenticated
  with check (author_id = (select auth.uid()));

create policy activities_update on public.activities
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy activities_delete on public.activities
  for delete to authenticated
  using (author_id = (select auth.uid()));

-- activity_photos
create policy activity_photos_select on public.activity_photos
  for select to authenticated
  using (private.can_view_activity(activity_id) and not private.is_blocked(author_id));

create policy activity_photos_insert on public.activity_photos
  for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_view_activity(activity_id));

create policy activity_photos_update on public.activity_photos
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy activity_photos_delete on public.activity_photos
  for delete to authenticated
  using (author_id = (select auth.uid()));

-- activity_kudos
create policy activity_kudos_select on public.activity_kudos
  for select to authenticated
  using (private.can_view_activity(activity_id) and not private.is_blocked(user_id));

create policy activity_kudos_insert on public.activity_kudos
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_view_activity(activity_id));

create policy activity_kudos_delete on public.activity_kudos
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- activity_comments
create policy activity_comments_select on public.activity_comments
  for select to authenticated
  using (deleted_at is null and private.can_view_activity(activity_id) and not private.is_blocked(author_id));

create policy activity_comments_insert on public.activity_comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_view_activity(activity_id));

create policy activity_comments_update on public.activity_comments
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy activity_comments_delete on public.activity_comments
  for delete to authenticated
  using (author_id = (select auth.uid()) or private.is_activity_author(activity_id));

-- =============================================================================
-- 5. Storage Bucket (`activity-photos`) — Private, RLS-protected
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('activity-photos', 'activity-photos', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy activity_photos_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy activity_photos_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy activity_photos_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy activity_photos_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

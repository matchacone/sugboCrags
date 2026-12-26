-- Live sharing (docs/social-schema.md §1.1).
-- The app publishes a copy of each shared log as one `activities` row. The raw logbook tables
-- stay unused, so activities no longer point at them.

-- =============================================================================
-- 1. Activities
-- =============================================================================

-- The old insert and update policies read the columns dropped below.
drop policy if exists activities_insert on public.activities;
drop policy if exists activities_update on public.activities;

alter table public.activities
  drop constraint if exists chk_activities_kind_fk,
  drop constraint if exists activities_check;

alter table public.activities
  drop column outdoor_session_id,
  drop column climb_log_id,
  drop column gym_session_id;

alter table public.activities alter column id set default gen_random_uuid();

alter table public.activities
  add column source_id text not null check (char_length(source_id) between 1 and 200),
  add column sends jsonb not null default '[]'::jsonb,
  add column gym_focus text check (gym_focus is null or gym_focus in ('training', 'hard-climbing', 'projecting')),
  add column gym_disciplines text[] not null default '{}';

alter table public.activities
  add constraint activities_author_source_key unique (author_id, source_id),
  add constraint chk_activities_shared_visibility check (visibility in ('public', 'followers')),
  add constraint chk_activities_sends check (jsonb_typeof(sends) = 'array' and pg_column_size(sends) <= 32768),
  add constraint chk_activities_gym_disciplines
    check (gym_disciplines <@ array['bouldering', 'top-rope', 'lead']::text[]),
  add constraint chk_activities_text check (
    char_length(place_name) between 1 and 120
    and (title is null or char_length(title) <= 80)
    and (summary_text is null or char_length(summary_text) <= 4000)
  );

create policy activities_insert on public.activities
  for insert to authenticated
  with check (author_id = (select auth.uid()));

create policy activities_update on public.activities
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

-- =============================================================================
-- 2. Profiles
-- =============================================================================

alter table public.profiles
  add column home_crag_id text,
  -- Null until the climber finishes first-time setup.
  add column accepted_terms_at timestamptz;

-- =============================================================================
-- 3. Blocking ends follows in both directions, so unblocking does not restore them
-- =============================================================================

create or replace function private.remove_follows_on_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows f
  where (f.follower_id = new.blocker_id and f.following_id = new.blocked_id)
     or (f.follower_id = new.blocked_id and f.following_id = new.blocker_id);
  return new;
end;
$$;

revoke execute on function private.remove_follows_on_block() from public, anon, authenticated;

create trigger trg_user_blocks_remove_follows
  after insert on public.user_blocks
  for each row execute function private.remove_follows_on_block();

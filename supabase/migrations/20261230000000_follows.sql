-- Following (docs/social-schema.md §1.1, phase 4b).

-- The server decides whether a follow is a request, so the app cannot get it wrong or choose.
-- follows_insert still refuses an accepted follow of a private account.
create or replace function private.set_follow_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Only for the app: administrators set the status they mean.
  if current_user <> 'authenticated' then
    return new;
  end if;
  -- The lists are ordered by it, so the app may not choose it.
  new.created_at := now();
  new.status := case
    when exists (select 1 from public.profiles p where p.id = new.following_id and p.is_private_account)
      then 'pending'
    else 'accepted'
  end;
  return new;
end;
$$;

drop trigger if exists set_follow_status on public.follows;
create trigger set_follow_status
  before insert on public.follows
  for each row execute function private.set_follow_status();

-- Row-level security hides follows that involve private accounts, so counting rows from the app
-- gives too few. This counts them all, only for a climber whose follows the caller may know about.
create or replace function public.follow_counts(climber uuid)
returns table (followers integer, following integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.follows f where f.following_id = climber and f.status = 'accepted'),
    (select count(*)::int from public.follows f where f.follower_id = climber and f.status = 'accepted')
  from public.profiles p
  where p.id = climber
    and not private.is_blocked(p.id)
    and (p.id = (select auth.uid()) or not p.is_private_account or private.is_accepted_follower(p.id));
$$;

revoke execute on function public.follow_counts(uuid) from public, anon;
grant execute on function public.follow_counts(uuid) to authenticated;

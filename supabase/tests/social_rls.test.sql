-- Row-level security for the live social features. Run: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(59);

-- Ana writes, Ben follows Ana, Cy is a stranger.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cy@example.com');

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
           json_build_object('sub', '00000000-0000-0000-0000-00000000000' || who, 'role', 'authenticated')::text,
           true);
$$;

create function pg_temp.post(who text, source text, vis text) returns void language sql as $$
  insert into public.activities
    (author_id, source_id, kind, visibility, occurred_on, place_name, sends, created_at, updated_at)
  values
    (('00000000-0000-0000-0000-00000000000' || who)::uuid, source, 'outdoor_session', vis,
     '2026-12-27', 'Cantabaco', '[{"name":"Route","outcome":"sent"}]', now(), now())
  on conflict (author_id, source_id) do update set visibility = excluded.visibility, updated_at = now();
$$;

select pg_temp.act_as('a');
select lives_ok($$select pg_temp.post('a', 'local-session:1', 'public')$$, 'author publishes a public post');
select lives_ok($$select pg_temp.post('a', 'local-session:2', 'followers')$$, 'author publishes a followers post');
select lives_ok($$select pg_temp.post('a', 'local-session:2', 'followers')$$, 'publishing again updates in place');
select is((select count(*)::int from public.activities), 2, 'no duplicate after republishing');
select throws_ok($$select pg_temp.post('a', 'local-session:3', 'private')$$, '23514', null, 'a private post is refused');
select throws_ok($$select pg_temp.post('b', 'local-session:9', 'public')$$, '42501', null, 'cannot publish as someone else');

select pg_temp.act_as('c');
select is((select count(*)::int from public.activities), 1, 'a stranger sees only the public post');
update public.activities set title = 'hijacked';
delete from public.activities;
select pg_temp.act_as('a');
select is((select count(*)::int from public.activities where title is null), 2, 'a stranger cannot edit or delete posts');

select pg_temp.act_as('b');
select lives_ok(
  $$insert into public.follows (follower_id, following_id) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')$$,
  'Ben follows Ana');
select is((select count(*)::int from public.activities), 2, 'a follower sees followers posts');
select lives_ok(
  $$insert into public.activity_kudos (activity_id, user_id)
    select id, '00000000-0000-0000-0000-00000000000b' from public.activities where source_id = 'local-session:2'$$,
  'a follower gives kudos');
select lives_ok(
  $$insert into public.activity_comments (id, activity_id, author_id, body)
    select gen_random_uuid(), id, '00000000-0000-0000-0000-00000000000b', 'Nice send'
    from public.activities where source_id = 'local-session:2'$$,
  'a follower comments');
select results_eq(
  $$select kudos_count, comments_count from public.activities where source_id = 'local-session:2'$$,
  $$values (1, 1)$$, 'counters follow kudos and comments');

select pg_temp.act_as('c');
select throws_ok(
  $$insert into public.activity_kudos (activity_id, user_id) values
    (gen_random_uuid(), '00000000-0000-0000-0000-00000000000c')$$,
  '42501', null, 'no kudos on a post you cannot see');
select is((select count(*)::int from public.activity_comments), 0, 'a stranger cannot read comments on a followers post');
select throws_ok(
  $$insert into public.follows (follower_id, following_id) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c')$$,
  '42501', null, 'cannot create a follow for someone else');

select pg_temp.act_as('a');
select lives_ok(
  $$insert into public.user_blocks (blocker_id, blocked_id) values
    ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')$$,
  'Ana blocks Ben');
select is((select count(*)::int from public.follows), 0, 'blocking removes the follow');

select pg_temp.act_as('b');
select is((select count(*)::int from public.activities), 0, 'a blocked climber sees no posts');
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0,
  'a blocked climber cannot see the profile');
select throws_ok(
  $$insert into public.follows (follower_id, following_id) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a blocked climber cannot follow again');

select pg_temp.act_as('a');
select lives_ok($$delete from public.activities where source_id = 'local-session:1'$$, 'author deletes a post');
select is((select count(*)::int from public.activities), 1, 'the deleted post is gone');

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from public.activities), 0, 'deleting an account removes its posts');

-- A private account's followers are hidden from strangers.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com');
update public.profiles set is_private_account = true where id = '00000000-0000-0000-0000-00000000000a';

select pg_temp.act_as('b');
select lives_ok(
  $$insert into public.follows (follower_id, following_id, status) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'pending')$$,
  'Ben asks to follow a private account');

select pg_temp.act_as('a');
update public.follows set status = 'accepted';

select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 0, 'a stranger cannot see a private account''s followers');
select lives_ok(
  $$insert into public.follows (follower_id, following_id, status) values
    ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'pending')$$,
  'Cy asks to follow too');
select is((select count(*)::int from public.follows), 1, 'a pending requester sees only their own request');

select pg_temp.act_as('a');
update public.follows set status = 'accepted' where follower_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 2, 'an approved follower sees the other followers');

reset role;
delete from public.follows where follower_id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set is_private_account = false where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 1, 'a public account''s followers stay visible');

-- Reports start open.
select throws_ok(
  $$insert into public.content_reports (id, reporter_id, target_type, target_id, reason, status) values
    (gen_random_uuid(), '00000000-0000-0000-0000-00000000000c', 'profile',
     '00000000-0000-0000-0000-00000000000a', 'spam', 'resolved')$$,
  '42501', null, 'a report cannot be filed as already resolved');
select lives_ok(
  $$insert into public.content_reports (id, reporter_id, target_type, target_id, reason) values
    (gen_random_uuid(), '00000000-0000-0000-0000-00000000000c', 'profile',
     '00000000-0000-0000-0000-00000000000a', 'spam')$$,
  'a new report is accepted');

select throws_ok($$truncate public.activity_kudos$$, '42501', null, 'a signed-in climber cannot empty a table');

select ok(
  not exists (
    select 1 from pg_tables t, unnest(array['anon', 'authenticated']) r
    where t.schemaname = 'public'
      and has_table_privilege(r, format('public.%I', t.tablename), 'TRUNCATE')),
  'no app role can empty any public table');

-- Blocks hide follows from the people in the block.
reset role;
insert into public.user_blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b');
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 0, 'a follow by someone you blocked is hidden');
reset role;
delete from public.user_blocks;

-- Pending requests stay between the two people, on public accounts too.
update public.follows set status = 'pending';
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 0, 'a stranger cannot see a pending request');

-- A private account cannot be followed without approval.
reset role;
delete from public.follows;
update public.profiles set is_private_account = true where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.act_as('c');
insert into public.follows (follower_id, following_id, status) values
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'accepted');
select is((select status from public.follows), 'pending', 'asking for accepted on a private account is only a request');
delete from public.follows;
insert into public.follows (follower_id, following_id) values
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
select is((select status from public.follows), 'pending', 'the default status does not get past a private account');
update public.follows set status = 'accepted';
select is((select status from public.follows), 'pending', 'a requester cannot approve their own request');

-- Who a private account follows is hidden too.
reset role;
delete from public.follows;
update public.profiles set is_private_account = false where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set is_private_account = true where id = '00000000-0000-0000-0000-00000000000b';
insert into public.follows (follower_id, following_id) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a');
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows), 0, 'a stranger cannot see who a private account follows');
select pg_temp.act_as('a');
select is((select count(*)::int from public.follows), 1, 'the followed account still sees its private follower');
reset role;
insert into public.follows (follower_id, following_id, status) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b', 'pending');
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows where follower_id = '00000000-0000-0000-0000-00000000000b'), 0,
  'a pending request does not reveal who a private account follows');
reset role;
update public.follows set status = 'accepted' where follower_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows where follower_id = '00000000-0000-0000-0000-00000000000b'), 1,
  'an approved follower sees who a private account follows');

-- With both sides private, approval from one of them is not enough.
reset role;
delete from public.follows;
update public.profiles set is_private_account = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.follows (follower_id, following_id) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b');
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows
  where follower_id = '00000000-0000-0000-0000-00000000000b'), 0, 'approval by one private side is not enough');
reset role;
insert into public.follows (follower_id, following_id) values
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
select pg_temp.act_as('c');
select is((select count(*)::int from public.follows
  where follower_id = '00000000-0000-0000-0000-00000000000b'), 1, 'approval by both private sides shows the follow');

-- Report and block.
reset role;
delete from public.follows;
delete from public.user_blocks;
select pg_temp.act_as('c');
select lives_ok(
  $$insert into public.content_reports (reporter_id, target_type, target_id, reason)
    values ('00000000-0000-0000-0000-00000000000c', 'profile', '00000000-0000-0000-0000-00000000000a', 'spam')$$,
  'a report needs no id from the app');
insert into public.user_blocks (blocker_id, blocked_id)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0,
  'a blocked profile is hidden from the blocker');
select results_eq($$select id from public.blocked_climbers()$$,
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$, 'the blocker can still list whom they blocked');
select pg_temp.act_as('a');
select is((select count(*)::int from public.blocked_climbers()), 0, 'the blocked climber sees no list of it');
reset role;
set local role anon;
select throws_ok($$select * from public.blocked_climbers()$$, '42501', null, 'signed-out callers cannot run it');

reset role;
insert into public.user_blocks (blocker_id, blocked_id)
  values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
select pg_temp.act_as('c');
select is((select handle from public.blocked_climbers()), null, 'blocking back someone who blocked you gives no name');

reset role;
delete from public.user_blocks;
select pg_temp.act_as('a');
select pg_temp.post('a', 'local-session:far', 'public');
update public.activities set created_at = 'infinity', occurred_on = '9999-01-01' where source_id = 'local-session:far';
select ok((select created_at <= now() and occurred_on <= current_date + 1
  from public.activities where source_id = 'local-session:far'), 'a post cannot be dated in the future');
select throws_ok(
  $$update public.activities set gym_disciplines = array['lead','lead','lead','lead'] where source_id = 'local-session:far'$$,
  '23514', null, 'a list of disciplines cannot be padded');

-- The server chooses whether a follow is a request.
reset role;
delete from public.follows;
delete from public.user_blocks;
update public.profiles set is_private_account = true where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set is_private_account = false where id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.act_as('c');
insert into public.follows (follower_id, following_id)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
insert into public.follows (follower_id, following_id, status)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b', 'pending');
select is((select status from public.follows where following_id = '00000000-0000-0000-0000-00000000000a'),
  'pending', 'following a private account is a request');
select is((select status from public.follows where following_id = '00000000-0000-0000-0000-00000000000b'),
  'accepted', 'following a public account is instant');
update public.follows set status = 'accepted' where following_id = '00000000-0000-0000-0000-00000000000a';
select is((select status from public.follows where following_id = '00000000-0000-0000-0000-00000000000a'),
  'pending', 'the follower cannot approve their own request');
select pg_temp.act_as('b');
delete from public.follows where follower_id = '00000000-0000-0000-0000-00000000000c';
select is((select count(*)::int from public.follows where following_id = '00000000-0000-0000-0000-00000000000b'),
  0, 'a climber can remove a follower');

reset role;
delete from public.follows;
insert into public.follows (follower_id, following_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted');
select pg_temp.act_as('c');
select is((select followers from public.follow_counts('00000000-0000-0000-0000-00000000000b')), 1,
  'counts include a follower whose own account is private');
select is((select count(*)::int from public.follow_counts('00000000-0000-0000-0000-00000000000a')), 0,
  'a stranger gets no counts for a private account');

select * from finish();
rollback;

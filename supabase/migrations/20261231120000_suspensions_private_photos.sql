-- Suspending users, photos only for signed-in users, posting limits, and email preferences.

-- ── Suspensions: written and read only by the server ────────────────────────
create table public.suspensions (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  reason       text not null default '' check (char_length(reason) <= 500),
  suspended_by uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index suspensions_suspended_by_idx on public.suspensions (suspended_by);
alter table public.suspensions enable row level security;  -- no policies: server only
revoke all on public.suspensions from public, anon, authenticated;
grant all on public.suspensions to service_role;

create function private.is_suspended() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.suspensions where user_id = auth.uid());
$$;
revoke all on function private.is_suspended() from public;
grant execute on function private.is_suspended() to authenticated;

-- A suspended user can't read or change anything. Restrictive policies are combined with the
-- existing ones using AND, so they can only take access away.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'listings', 'saved_listings', 'requests', 'messages',
                           'match_interests', 'matches', 'notifications', 'blocks']
  loop
    execute format('create policy "not suspended" on public.%I as restrictive for all to authenticated
                    using (not (select private.is_suspended()))
                    with check (not (select private.is_suspended()))', t);
  end loop;
end $$;
create policy "not suspended" on storage.objects as restrictive for all to authenticated
  using (not (select private.is_suspended()))
  with check (not (select private.is_suspended()));

-- Everyone the caller must not see or message: blocks in either direction, and suspended users.
create or replace function private.blocked_user_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select blocked_id from public.blocks where blocker_id = auth.uid()
  union
  select blocker_id from public.blocks where blocked_id = auth.uid()
  union
  select user_id from public.suspensions;
$$;

-- Mutual matching is no longer used. It also let matched people read each other's whole profile.
revoke execute on function public.set_match_interest(bigint, uuid, boolean) from authenticated;
alter policy "read own or matched profiles" on public.profiles using (user_id = (select auth.uid()));
alter policy "read own or matched profiles" on public.profiles rename to "read own profile";

-- ── Posting limits: each message emails someone, each listing can start AI matching ──
create function private.limit_daily() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.use_daily_quota(auth.uid(), tg_argv[0], tg_argv[1]::integer) then
    raise exception 'You''ve reached today''s limit. Try again tomorrow.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.limit_daily() from public;

create trigger limit_daily before insert on public.messages
  for each row execute function private.limit_daily('message', '100');
create trigger limit_daily before insert on public.listings
  for each row execute function private.limit_daily('listing', '10');
create trigger limit_daily before insert on public.requests
  for each row execute function private.limit_daily('request', '10');

create function private.upload_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where name like auth.uid()::text || '/%';
$$;
revoke all on function private.upload_count() from public;
grant execute on function private.upload_count() to authenticated;
alter policy "upload to own folder" on storage.objects
  with check (
    bucket_id in ('listing-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.upload_count()) < 200
  );

-- ── Photos ──────────────────────────────────────────────────────────────────
-- Signed-in users can open photos of listings they can see. The listings rules (blocks,
-- suspensions) apply inside this check. The buckets become private in the next migration.
create policy "read photos of visible listings" on storage.objects for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.listings l, unnest(l.photos) as photo
      where right(photo, length(name) + 1) = '/' || name
    )
  );

-- ── Fair housing ────────────────────────────────────────────────────────────
-- "Female only" or "male only" is allowed for shared homes, not for whole units.
update public.listings set gender_preference = 'any'
  where gender_preference <> 'any' and type not in ('Private Room', 'Shared Room');
alter table public.listings add constraint listings_gender_shared_only
  check (gender_preference = 'any' or type in ('Private Room', 'Shared Room'));

-- ── Email preferences: server only. The token is the unsubscribe link's key ─
create table public.email_preferences (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  token        uuid not null unique default gen_random_uuid(),
  match_emails boolean not null default true
);
alter table public.email_preferences enable row level security;  -- no policies: server only
revoke all on public.email_preferences from public, anon, authenticated;
grant all on public.email_preferences to service_role;

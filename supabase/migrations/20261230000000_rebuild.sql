-- Nestco database: tables, access rules, storage.
--
-- Works on the original hand-made database or on an empty Supabase project.
-- On the original, old tables move untouched to the private "legacy" schema and cleaned
-- copies of their rows go into the new tables. Everything runs in one transaction.

-- ════ 1. Archive the original tables, if there are any ════
create schema if not exists legacy;
revoke all on schema legacy from public;

do $$
declare
  t text;
  p record;
begin
  foreach t in array array['profiles', 'listings', 'saved_listings', 'requests', 'messages',
                           'matches', 'notifications', 'chat_usage', 'workspace_members', 'workspace_tasks']
  loop
    if to_regclass(format('public.%I', t)) is not null then
      if exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime drop table public.%I', t);
      end if;
      execute format('alter table public.%I set schema legacy', t);
    end if;
  end loop;

  -- Policies add up, so any old one left behind would weaken the new rules.
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname in ('public', 'legacy') or (schemaname = 'storage' and tablename = 'objects')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;

  -- Waitlist and pending_listings stay for the admin page, which reads them as the server.
  for t in select tablename from pg_tables where schemaname in ('public', 'legacy') loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('alter table public.%I enable row level security', t);
    end if;
    if to_regclass(format('legacy.%I', t)) is not null then
      execute format('alter table legacy.%I enable row level security', t);
      execute format('revoke all on legacy.%I from public, anon, authenticated', t);
    end if;
  end loop;
end $$;

-- ════ 2. Tables ════
create schema if not exists private;  -- helpers the REST API must never expose

-- One row per user, created automatically at signup.
create table public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  name           text check (char_length(name) <= 100),
  age            integer check (age between 16 and 120),
  major          text check (char_length(major) <= 100),
  year_in_school text check (char_length(year_in_school) <= 30),
  gender         text check (char_length(gender) <= 30),
  bio            text check (char_length(bio) <= 2000),
  avatar_url     text check (char_length(avatar_url) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.listings (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references auth.users (id) on delete cascade,
  title              text check (char_length(title) <= 200),
  type               text not null check (type in ('Private Room', 'Shared Room', 'Entire Studio', 'Entire 1BR', 'Entire 2BR')),
  address            text not null check (char_length(btrim(address)) between 1 and 300),
  price              integer not null check (price > 0),
  utilities_included boolean not null default false,
  available_from     date not null,
  available_to       date,
  furnished          boolean not null default false,
  parking            boolean not null default false,
  pets               boolean not null default false,
  smokers            boolean not null default false,
  dwinelle_distance  integer check (dwinelle_distance >= 0),
  gender_preference  text not null default 'any' check (gender_preference in ('any', 'female', 'male')),
  num_roommates      integer not null default 0 check (num_roommates >= 0),
  roommate_genders   text check (roommate_genders in ('all male', 'all female', 'mixed')),
  roommate_age_min   integer,
  roommate_age_max   integer,
  description        text not null default '' check (char_length(description) <= 5000),
  photos             text[] not null default '{}' check (cardinality(photos) <= 20),
  created_at         timestamptz not null default now(),
  constraint listings_dates_in_order check (available_to >= available_from),
  constraint listings_ages_in_order check (roommate_age_max >= roommate_age_min)
);
create index listings_user_id_idx on public.listings (user_id);
create index listings_created_at_idx on public.listings (created_at desc);

create table public.saved_listings (
  user_id    uuid not null references auth.users (id) on delete cascade,
  listing_id bigint not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_listings_listing_id_idx on public.saved_listings (listing_id);

-- No email column: posts are visible to every signed-in user.
create table public.requests (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references auth.users (id) on delete cascade,
  description        text not null check (char_length(btrim(description)) between 1 and 5000),
  max_price          integer check (max_price >= 0),
  room_types         text[] check (cardinality(room_types) <= 10),
  gender_preference  text check (char_length(gender_preference) <= 30),
  furnished          boolean,
  utilities_included boolean,
  available_from     date,
  max_walk_minutes   integer check (max_walk_minutes > 0),
  pets               boolean,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  expires_at         timestamptz not null default now() + interval '60 days'
);
create index requests_user_id_idx on public.requests (user_id);
create index requests_open_idx on public.requests (created_at desc) where is_active;

-- No email column: the recipient can read the whole row.
create table public.messages (
  id           bigint generated always as identity primary key,
  sender_id    uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  listing_id   bigint not null references public.listings (id) on delete cascade,
  content      text not null check (char_length(btrim(content)) between 1 and 5000),
  created_at   timestamptz not null default now(),
  notified_at  timestamptz,  -- set by the server; allows one email per message
  constraint messages_not_to_self check (sender_id <> recipient_id)
);
create index messages_sender_id_idx on public.messages (sender_id, created_at);
create index messages_recipient_id_idx on public.messages (recipient_id, created_at);
create index messages_listing_id_idx on public.messages (listing_id);

-- One-sided interest. Private to the person who expressed it.
create table public.match_interests (
  listing_id bigint not null references public.listings (id) on delete cascade,
  renter_id  uuid not null references auth.users (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (listing_id, renter_id, user_id)
);
create index match_interests_user_id_idx on public.match_interests (user_id);
create index match_interests_renter_id_idx on public.match_interests (renter_id);

-- Exists only once interest has been mutual. matched_at is cleared if either side withdraws.
-- Written only by set_match_interest() (part 2).
create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  listing_id  bigint not null references public.listings (id) on delete cascade,
  lister_id   uuid not null references auth.users (id) on delete cascade,
  renter_id   uuid not null references auth.users (id) on delete cascade,
  matched_at  timestamptz,
  notified_at timestamptz,
  unique (listing_id, renter_id, lister_id),
  check (lister_id <> renter_id)
);
create index matches_lister_id_idx on public.matches (lister_id);
create index matches_renter_id_idx on public.matches (renter_id);

create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  type       text not null check (type in ('listing_match', 'request_match')),
  listing_id bigint not null references public.listings (id) on delete cascade,
  request_id bigint not null references public.requests (id) on delete cascade,
  score      integer not null check (score between 0 and 100),
  reason     text not null default '',
  read       boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, type, listing_id, request_id)
);
create index notifications_listing_id_idx on public.notifications (listing_id);
create index notifications_request_id_idx on public.notifications (request_id);

create table public.chat_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  count   integer not null default 0,
  primary key (user_id, day)
);

-- Internal team pages (/workspace). Server-only.
create table public.workspace_members (
  id         bigint generated always as identity primary key,
  name       text not null,
  added_by   uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.workspace_tasks (
  id                 bigint generated always as identity primary key,
  title              text not null,
  assigned_to_member bigint references public.workspace_members (id) on delete set null,
  created_by         uuid references auth.users (id) on delete set null,
  completed          boolean not null default false,
  completed_at       timestamptz,
  created_at         timestamptz not null default now()
);

-- ════ 3. Who can do what ════
--
-- Two layers: grants decide which columns a role can touch, policies decide which rows.
-- Logged-out visitors (anon) get nothing. The server's service_role bypasses policies.

-- ── Start from zero ─────────────────────────────────────────────────────────
revoke all on all tables in schema public from public, anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant usage on schema public to anon, authenticated, service_role;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;  -- to call policy helpers only

alter table public.profiles          enable row level security;
alter table public.listings          enable row level security;
alter table public.saved_listings    enable row level security;
alter table public.requests          enable row level security;
alter table public.messages          enable row level security;
alter table public.match_interests   enable row level security;
alter table public.matches           enable row level security;
alter table public.notifications     enable row level security;
alter table public.chat_usage        enable row level security;  -- no policies: server only
alter table public.workspace_members enable row level security;  -- no policies: server only
alter table public.workspace_tasks   enable row level security;  -- no policies: server only

-- ── Signup: .edu addresses only ──────────────────────────────────────
create function private.check_email_domain() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or lower(new.email) not like '%.edu' then
    raise exception 'Signups are limited to .edu email addresses';
  end if;
  return new;
end $$;

create trigger check_email_domain_on_signup
  before insert on auth.users
  for each row execute function private.check_email_domain();
-- Existing accounts with other addresses keep working; only a changed address is checked.
create trigger check_email_domain_on_change
  before update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.check_email_domain();

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger create_profile
  after insert on auth.users
  for each row execute function private.create_profile();

-- ── Profiles: your own, plus anyone you are currently matched with ──────────
grant select on public.profiles to authenticated;
grant insert (user_id, name, age, major, year_in_school, gender, bio, avatar_url, updated_at),
      update (user_id, name, age, major, year_in_school, gender, bio, avatar_url, updated_at)
  on public.profiles to authenticated;

create policy "read own or matched profiles" on public.profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.matches m
      where m.matched_at is not null
        and (select auth.uid()) in (m.lister_id, m.renter_id)
        and profiles.user_id in (m.lister_id, m.renter_id)
    )
  );
create policy "create own profile" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Listings: any signed-in user reads, owners write ────────────────────────
grant select, delete on public.listings to authenticated;
grant insert (user_id, title, type, address, price, utilities_included, available_from, available_to,
              furnished, parking, pets, smokers, dwinelle_distance, gender_preference, num_roommates,
              roommate_genders, roommate_age_min, roommate_age_max, description, photos),
      update (title, type, address, price, utilities_included, available_from, available_to,
              furnished, parking, pets, smokers, dwinelle_distance, gender_preference, num_roommates,
              roommate_genders, roommate_age_min, roommate_age_max, description, photos)
  on public.listings to authenticated;

create policy "signed-in users read listings" on public.listings for select to authenticated
  using (true);
create policy "create own listings" on public.listings for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own listings" on public.listings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own listings" on public.listings for delete to authenticated
  using (user_id = (select auth.uid()));

-- ── Saved listings: private ─────────────────────────────────────────────────
grant select, delete on public.saved_listings to authenticated;
grant insert (user_id, listing_id) on public.saved_listings to authenticated;

create policy "read own saves" on public.saved_listings for select to authenticated
  using (user_id = (select auth.uid()));
create policy "create own saves" on public.saved_listings for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "delete own saves" on public.saved_listings for delete to authenticated
  using (user_id = (select auth.uid()));

-- ── Requests: signed-in users read open ones, owners write ──────────────────
grant select, delete on public.requests to authenticated;
grant insert (user_id, description, max_price, room_types, gender_preference, furnished,
              utilities_included, available_from, max_walk_minutes, pets)
  on public.requests to authenticated;

create policy "read open or own requests" on public.requests for select to authenticated
  using ((is_active and expires_at > now()) or user_id = (select auth.uid()));
create policy "create own requests" on public.requests for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "delete own requests" on public.requests for delete to authenticated
  using (user_id = (select auth.uid()));

-- ── Messages: participants only, and always about a real listing ────────────
-- A renter may message a listing's owner. An owner may message someone who has an open
-- housing request, or with whom they already have a conversation about that listing.
create function private.can_message(p_listing_id bigint, p_recipient_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.listings l
    where l.id = p_listing_id
      and (
        l.user_id = p_recipient_id
        or (
          l.user_id = auth.uid()
          and (
            exists (
              select 1 from public.requests r
              where r.user_id = p_recipient_id and r.is_active and r.expires_at > now()
            )
            or exists (
              select 1 from public.messages m
              where m.listing_id = p_listing_id
                and ((m.sender_id = p_recipient_id and m.recipient_id = auth.uid())
                  or (m.sender_id = auth.uid() and m.recipient_id = p_recipient_id))
            )
          )
        )
      )
  );
$$;
revoke all on function private.can_message(bigint, uuid) from public;
grant execute on function private.can_message(bigint, uuid) to authenticated;

grant select on public.messages to authenticated;
grant insert (sender_id, recipient_id, listing_id, content) on public.messages to authenticated;

create policy "participants read messages" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy "send messages about a listing" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_message(listing_id, recipient_id)
  );

-- ── Matching ────────────────────────────────────────────────────────────────
-- Users see only their own interest, and matches they are part of. Neither table is
-- writable directly, so nobody can fake the other side's interest.
grant select on public.match_interests, public.matches to authenticated;

create policy "read own interest" on public.match_interests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "participants read matches" on public.matches for select to authenticated
  using ((select auth.uid()) in (lister_id, renter_id));

-- Sets the caller's own interest in a conversation. Returns the match row, if there is one.
create function public.set_match_interest(p_listing_id bigint, p_renter_id uuid, p_interested boolean)
returns setof public.matches
language plpgsql security definer set search_path = '' as $$
declare
  v_me     uuid := auth.uid();
  v_lister uuid;
begin
  select user_id into v_lister from public.listings where id = p_listing_id;

  if v_me is null or v_lister is null or v_lister = p_renter_id
     or v_me not in (v_lister, p_renter_id)
     or not exists (
       select 1 from public.messages m
       where m.listing_id = p_listing_id
         and ((m.sender_id = v_lister and m.recipient_id = p_renter_id)
           or (m.sender_id = p_renter_id and m.recipient_id = v_lister))
     )
  then
    raise exception 'Not part of this conversation' using errcode = '42501';
  end if;

  -- Serialize both sides, so simultaneous clicks cannot miss each other.
  perform pg_advisory_xact_lock(hashtextextended(p_listing_id || ':' || p_renter_id, 0));

  if p_interested then
    insert into public.match_interests (listing_id, renter_id, user_id)
    values (p_listing_id, p_renter_id, v_me) on conflict do nothing;
  else
    delete from public.match_interests
    where listing_id = p_listing_id and renter_id = p_renter_id and user_id = v_me;
  end if;

  if (select count(*) from public.match_interests
      where listing_id = p_listing_id and renter_id = p_renter_id
        and user_id in (v_lister, p_renter_id)) = 2
  then
    insert into public.matches as m (listing_id, lister_id, renter_id, matched_at)
    values (p_listing_id, v_lister, p_renter_id, now())
    on conflict (listing_id, renter_id, lister_id)
      do update set matched_at = excluded.matched_at where m.matched_at is null;
  else
    update public.matches set matched_at = null
    where listing_id = p_listing_id and renter_id = p_renter_id and matched_at is not null;
  end if;

  return query select * from public.matches
    where listing_id = p_listing_id and renter_id = p_renter_id and lister_id = v_lister;
end $$;
revoke all on function public.set_match_interest(bigint, uuid, boolean) from public, anon;
grant execute on function public.set_match_interest(bigint, uuid, boolean) to authenticated;

-- ── Notifications: created by the server; owners can only mark them read ────
grant select on public.notifications to authenticated;
grant update (read) on public.notifications to authenticated;

create policy "read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── AI chat limit ───────────────────────────────────────────────────────────
-- Counts one message for the caller. False once today's limit is reached.
create function public.increment_chat_usage(p_user_id uuid, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  insert into public.chat_usage as u (user_id, day, count)
  values (p_user_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = u.count + 1 where u.count < p_limit;

  return found;
end $$;
revoke all on function public.increment_chat_usage(uuid, integer) from public, anon;
grant execute on function public.increment_chat_usage(uuid, integer) to authenticated;

-- ════ 4. Photo storage and live inbox updates ════
-- Public buckets: anyone with a photo's URL can view it. Uploads are limited below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-photos', 'listing-photos', true, 10485760, array['image/jpeg']),
  ('avatars', 'avatars', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Files live under a folder named after the uploader's user id.
create policy "read own files" on storage.objects for select to authenticated
  using (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "replace own files" on storage.objects for update to authenticated
  using (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('listing-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime applies the same row policies as normal reads.
alter publication supabase_realtime add table public.messages, public.matches;

-- ════ 5. Copy cleaned rows from the original tables ════
insert into public.profiles (user_id) select id from auth.users on conflict do nothing;

do $$
begin
  if to_regclass('legacy.listings') is null then return; end if;  -- empty project

  update public.profiles p set
    name = o.name, major = o.major, year_in_school = o.year_in_school, gender = o.gender,
    age = case when o.age between 16 and 120 then o.age end,
    bio = o.bio, avatar_url = o.avatar_url, updated_at = coalesce(o.updated_at, now())
  from legacy.profiles o where o.user_id = p.user_id;

  insert into public.listings (id, user_id, title, type, address, price, utilities_included, available_from,
    available_to, furnished, parking, pets, smokers, dwinelle_distance, gender_preference, num_roommates,
    roommate_genders, roommate_age_min, roommate_age_max, description, photos, created_at)
  overriding system value
  select id, user_id, title,
    case type when 'Studio' then 'Entire Studio' when '1BR' then 'Entire 1BR' when '2BR' then 'Entire 2BR' else type end,
    address, price, coalesce(utilities_included, false), available_from,
    available_to, coalesce(furnished, false), coalesce(parking, false), coalesce(pets, false), coalesce(smokers, false),
    dwinelle_distance, lower(coalesce(gender_preference, 'any')), coalesce(num_roommates, 0),
    lower(roommate_genders), roommate_age_min, roommate_age_max, coalesce(description, ''),
    coalesce(photos, '{}'), coalesce(created_at, now())
  from legacy.listings where user_id in (select id from auth.users);

  insert into public.requests (id, user_id, description, max_price, room_types, gender_preference, furnished,
    utilities_included, available_from, max_walk_minutes, pets, is_active, created_at, expires_at)
  overriding system value
  select id, user_id, description, max_price, room_types, gender_preference, furnished,
    utilities_included, available_from, max_walk_minutes, pets, coalesce(is_active, true),
    coalesce(created_at, now()), coalesce(expires_at, now())
  from legacy.requests where user_id in (select id from auth.users);

  insert into public.saved_listings (user_id, listing_id, created_at)
  select user_id, listing_id, coalesce(created_at, now()) from legacy.saved_listings
  where user_id in (select id from auth.users) and listing_id in (select id from public.listings)
  on conflict do nothing;

  -- Messages to yourself or with no recipient were never shown properly; they stay archived.
  -- Marked as notified so nobody is emailed about old messages.
  insert into public.messages (id, sender_id, recipient_id, listing_id, content, created_at, notified_at)
  overriding system value
  select id, sender_id, recipient_id, listing_id, content, coalesce(created_at, now()), coalesce(created_at, now())
  from legacy.messages
  where sender_id <> recipient_id
    and sender_id in (select id from auth.users) and recipient_id in (select id from auth.users)
    and listing_id in (select id from public.listings);

  insert into public.match_interests (listing_id, renter_id, user_id, created_at)
  select m.listing_id, m.renter_id, i.user_id, coalesce(m.created_at, now())
  from legacy.matches m
  join public.listings l on l.id = m.listing_id and l.user_id = m.lister_id
  cross join lateral (values (m.lister_id, m.lister_interested), (m.renter_id, m.renter_interested)) i (user_id, interested)
  where i.interested and m.lister_id <> m.renter_id and m.renter_id in (select id from auth.users)
  on conflict do nothing;

  insert into public.matches (id, listing_id, lister_id, renter_id, matched_at, notified_at)
  select m.id, m.listing_id, m.lister_id, m.renter_id, coalesce(m.matched_at, now()), coalesce(m.matched_at, now())
  from legacy.matches m
  join public.listings l on l.id = m.listing_id and l.user_id = m.lister_id
  where m.lister_interested and m.renter_interested
    and m.lister_id <> m.renter_id and m.renter_id in (select id from auth.users);

  if to_regclass('legacy.workspace_tasks') is not null then
    insert into public.workspace_tasks (id, title, created_by, completed, completed_at, created_at)
    overriding system value
    select id, title, (select u.id from auth.users u where u.id = created_by), coalesce(completed, false),
      completed_at, coalesce(created_at, now())
    from legacy.workspace_tasks;
  end if;

  -- New rows continue after the highest archived id, so old links never point at new listings.
  perform setval(pg_get_serial_sequence('public.listings', 'id'), (select coalesce(max(id), 0) + 1 from legacy.listings), false);
  perform setval(pg_get_serial_sequence('public.requests', 'id'), (select coalesce(max(id), 0) + 1 from legacy.requests), false);
  perform setval(pg_get_serial_sequence('public.messages', 'id'), (select coalesce(max(id), 0) + 1 from legacy.messages), false);
  perform setval(pg_get_serial_sequence('public.workspace_tasks', 'id'), (select coalesce(max(id), 0) + 1 from public.workspace_tasks), false);
end $$;

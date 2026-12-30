-- Reporting, blocking, and daily limits on actions that cost money or send email.

-- ── Blocks ──────────────────────────────────────────────────────────────────
create table public.blocks (
  blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index blocks_blocked_id_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
revoke all on public.blocks from public, anon, authenticated;
grant all on public.blocks to service_role;
grant select, delete on public.blocks to authenticated;
grant insert (blocked_id) on public.blocks to authenticated;

-- People can see and undo their own blocks. Nobody is told who blocked them.
create policy "read own blocks" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "create own blocks" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "delete own blocks" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Everyone the caller has blocked or been blocked by.
create function private.blocked_user_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select blocked_id from public.blocks where blocker_id = auth.uid()
  union
  select blocker_id from public.blocks where blocked_id = auth.uid();
$$;
revoke all on function private.blocked_user_ids() from public;
grant execute on function private.blocked_user_ids() to authenticated;

-- A block hides both people's listings and requests from each other, and stops messages.
alter policy "signed-in users read listings" on public.listings
  using (user_id not in (select private.blocked_user_ids()));
alter policy "read open or own requests" on public.requests
  using (
    user_id = (select auth.uid())
    or (is_active and expires_at > now() and user_id not in (select private.blocked_user_ids()))
  );
alter policy "send messages about a listing" on public.messages
  with check (
    sender_id = (select auth.uid())
    and private.can_message(listing_id, recipient_id)
    and recipient_id not in (select private.blocked_user_ids())
  );

-- ── Reports: written and read only by the server ────────────────────────────
create table public.reports (
  id               bigint generated always as identity primary key,
  reporter_id      uuid references auth.users (id) on delete set null,
  reported_user_id uuid references auth.users (id) on delete set null,
  kind             text not null check (kind in ('listing', 'request', 'conversation')),
  target_id        bigint not null,  -- listing id, or request id when kind = 'request'
  reason           text not null check (reason in ('scam', 'inaccurate', 'harassment', 'discrimination', 'other')),
  details          text not null default '' check (char_length(details) <= 2000),
  snapshot         text not null default '',  -- what was reported, in case it is later changed or deleted
  status           text not null default 'open' check (status in ('open', 'reviewed')),
  created_at       timestamptz not null default now(),
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users (id) on delete set null
);
create index reports_created_at_idx on public.reports (created_at desc);
create index reports_reported_user_id_idx on public.reports (reported_user_id);
create index reports_reviewed_by_idx on public.reports (reviewed_by);
-- One open report per person per thing, so repeat clicks don't send repeat emails.
create unique index reports_one_open_idx
  on public.reports (reporter_id, reported_user_id, kind, target_id) where status = 'open';

alter table public.reports enable row level security;  -- no policies: server only
revoke all on public.reports from public, anon, authenticated;
grant all on public.reports to service_role;

-- ── Daily limits ────────────────────────────────────────────────────────────
create table public.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  action  text not null,
  day     date not null,
  count   integer not null,
  primary key (user_id, action, day)
);
alter table public.daily_usage enable row level security;  -- no policies: server only
revoke all on public.daily_usage from public, anon, authenticated;
grant all on public.daily_usage to service_role;

-- Counts one use. False once today's limit is reached.
create function public.use_daily_quota(p_user_id uuid, p_action text, p_limit integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  insert into public.daily_usage as u (user_id, action, day, count)
  values (p_user_id, p_action, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, action, day) do update set count = u.count + 1 where u.count < p_limit;
  return found;
end $$;
revoke all on function public.use_daily_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.use_daily_quota(uuid, text, integer) to service_role;

-- Photos stay for 50 days after no listing uses them (the listing was deleted, the photo was
-- removed from it, or the post was never finished). The daily job then deletes them.
create table public.unused_photos (
  path         text primary key,  -- path inside the listing-photos bucket
  unused_since timestamptz not null default now()
);
alter table public.unused_photos enable row level security;  -- no policies: server only
revoke all on public.unused_photos from public, anon, authenticated;
grant all on public.unused_photos to service_role;

-- Updates the list and returns the photos that are due. Files must be deleted through the
-- storage API, so the caller does that; their rows clear on the next run.
create function public.unused_photos_due() returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  create temp table unused on commit drop as
    select o.name from storage.objects o
    where o.bucket_id = 'listing-photos'
      and not exists (
        -- Same test as the "read photos of visible listings" policy
        select 1 from public.listings l, unnest(l.photos) as photo
        where right(photo, length(o.name) + 1) = '/' || o.name
      );
  -- Used again, or already deleted
  delete from public.unused_photos p where not exists (select 1 from pg_temp.unused u where u.name = p.path);
  insert into public.unused_photos (path) select name from pg_temp.unused on conflict do nothing;
  return query
    select path from public.unused_photos
    where unused_since < now() - interval '50 days'
    order by unused_since limit 500;
end $$;
revoke all on function public.unused_photos_due() from public, anon, authenticated;
grant execute on function public.unused_photos_due() to service_role;

-- Starts the 50 days for photos that are already unused
select public.unused_photos_due();

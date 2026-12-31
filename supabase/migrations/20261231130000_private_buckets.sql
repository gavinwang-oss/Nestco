-- Run only once the site that requests signed photo links is live; older versions use public links.
update storage.buckets set public = false where id in ('listing-photos', 'avatars');

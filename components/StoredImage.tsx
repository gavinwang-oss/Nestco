"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Photos are private: the database stores each photo's address, and a signed-in browser swaps it
// for a link that works for an hour. Anything not in our own storage is never loaded.
const LIFETIME_MS = 60 * 60 * 1000;
const STORED = /\/storage\/v1\/object\/public\/(listing-photos|avatars)\/([^?]+)/;

type Entry = { expires: number; link: Promise<string | null> };
const cache = new Map<string, Entry>();
let queue: { bucket: string; path: string; resolve: (link: string | null) => void }[] = [];

async function flush() {
  const batch = queue;
  queue = [];
  for (const bucket of new Set(batch.map((b) => b.bucket))) {
    const items = batch.filter((b) => b.bucket === bucket);
    const { data } = await supabase.storage.from(bucket).createSignedUrls(items.map((i) => i.path), LIFETIME_MS / 1000);
    const links = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
    for (const item of items) item.resolve(links.get(item.path) || null);
  }
}

function signedLink(src: string): Promise<string | null> {
  const hit = cache.get(src);
  if (hit && hit.expires > Date.now()) return hit.link;
  const match = src.match(STORED);
  if (!match) return Promise.resolve(null);
  const link = new Promise<string | null>((resolve) => {
    // Photos that appear together are signed in one request
    if (queue.length === 0) setTimeout(flush, 0);
    queue.push({ bucket: match[1], path: decodeURIComponent(match[2]), resolve });
  });
  cache.set(src, { expires: Date.now() + LIFETIME_MS * 0.9, link });
  link.then((url) => { if (!url) cache.delete(src); }); // so a failure is retried next time
  return link;
}

export default function StoredImage({ src, alt, ...props }: Omit<React.ComponentProps<"img">, "src"> & { src: string }) {
  const [loaded, setLoaded] = useState<{ src: string; link: string | null } | null>(null);

  useEffect(() => {
    let current = true;
    signedLink(src).then((link) => { if (current) setLoaded({ src, link }); });
    return () => { current = false; };
  }, [src]);

  if (loaded?.src !== src || !loaded.link) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} src={loaded.link} alt={alt ?? ""} />;
}

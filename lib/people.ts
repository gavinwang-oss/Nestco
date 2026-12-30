import { supabase } from "@/lib/supabase";

export type Person = { name: string | null; school: string | null };

/** First name and school of people you may see (see /api/people). Never returns emails. */
export async function fetchPeople(userIds: string[]): Promise<Record<string, Person>> {
  const ids = [...new Set(userIds)].slice(0, 50);
  if (ids.length === 0) return {};
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return {};
  try {
    const res = await fetch("/api/people", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ ids }),
    });
    return res.ok ? (await res.json()).people : {};
  } catch {
    return {};
  }
}

/** Returns true if the signed-in user still has no name on their profile. */
export async function needsName(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from("profiles").select("name").eq("user_id", userId).maybeSingle();
  return !error && !data?.name?.trim();
}

export async function saveName(userId: string, name: string): Promise<boolean> {
  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: userId, name: name.trim(), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return !error;
}

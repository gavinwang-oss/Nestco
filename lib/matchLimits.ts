import type { SupabaseClient } from "@supabase/supabase-js";

// Each scan makes one AI call per candidate and can email that many people.
const SCANS_PER_DAY = 5;
export const MAX_CANDIDATES = 50;

/** Counts one matching scan for the user. False if they are out for today, or it can't be checked. */
export async function claimMatchScan(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await admin.rpc("use_daily_quota", {
    p_user_id: userId,
    p_action: "match_scan",
    p_limit: SCANS_PER_DAY,
  });
  if (error) console.error("Match limit check failed:", error.message);
  return data === true;
}

/** Everyone to leave out of this user's matches: blocks in either direction, and suspended users. */
export async function hiddenUserIds(admin: SupabaseClient, userId: string): Promise<Set<string>> {
  const [blocks, suspensions] = await Promise.all([
    admin.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`),
    admin.from("suspensions").select("user_id"),
  ]);
  if (blocks.error || suspensions.error) throw blocks.error ?? suspensions.error;
  return new Set([
    ...blocks.data.map((b) => (b.blocker_id === userId ? b.blocked_id : b.blocker_id)),
    ...suspensions.data.map((s) => s.user_id),
  ]);
}

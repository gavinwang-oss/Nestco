import { NextRequest, NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";
import type { AdminUser } from "@/lib/adminUsers";
import { isAdminEmail } from "@/lib/admin";
import { requireAdmin } from "@/lib/requireAdmin";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const tally = (ids: (string | null)[]) => {
  const counts = new Map<string, number>();
  for (const id of ids) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
};

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const accounts: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
    accounts.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const [profiles, listings, reports, suspensions] = await Promise.all([
    supabase.from("profiles").select("user_id, name"),
    supabase.from("listings").select("user_id"),
    supabase.from("reports").select("reported_user_id"),
    supabase.from("suspensions").select("user_id, reason, created_at"),
  ]);
  if (profiles.error || listings.error || reports.error || suspensions.error) {
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
  const names = new Map(profiles.data.map((p) => [p.user_id, p.name as string | null]));
  const listingCounts = tally(listings.data.map((l) => l.user_id));
  const reportCounts = tally(reports.data.map((r) => r.reported_user_id));
  const suspended = new Map(suspensions.data.map((s) => [s.user_id, { reason: s.reason, created_at: s.created_at }]));

  const users: AdminUser[] = accounts
    .map((u) => ({
      id: u.id,
      email: u.email ?? null,
      name: names.get(u.id) ?? null,
      created_at: u.created_at,
      admin: isAdminEmail(u.email),
      listings: listingCounts.get(u.id) ?? 0,
      reports: reportCounts.get(u.id) ?? 0,
      suspension: suspended.get(u.id) ?? null,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return NextResponse.json({ users });
}

// Suspends someone, or lifts it. The database rules and requireUser() enforce it immediately.
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const { user_id, suspended, reason } = await req.json();
  if (typeof user_id !== "string" || !UUID.test(user_id) || typeof suspended !== "boolean") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!suspended) {
    const { error } = await supabase.from("suspensions").delete().eq("user_id", user_id);
    if (error) return NextResponse.json({ error: "Couldn't lift the suspension" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const { data: { user } } = await supabase.auth.admin.getUserById(user_id);
  if (!user) return NextResponse.json({ error: "That account no longer exists" }, { status: 404 });
  if (isAdminEmail(user.email)) return NextResponse.json({ error: "Admins can't be suspended" }, { status: 400 });
  const { error } = await supabase.from("suspensions").upsert({
    user_id,
    reason: typeof reason === "string" ? reason.trim().slice(0, 500) : "",
    suspended_by: auth.user.id,
  });
  if (error) return NextResponse.json({ error: "Couldn't suspend that user" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

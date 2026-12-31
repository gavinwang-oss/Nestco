import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/requireAdmin";
import type { AdminReport } from "@/lib/reports";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  // "open" sorts before "reviewed", so open reports are never cut off by the limit
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("status")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });

  const ids = [...new Set(data.flatMap((r) => [r.reporter_id, r.reported_user_id]).filter(Boolean))] as string[];
  const [{ data: profiles }, accounts] = await Promise.all([
    supabase.from("profiles").select("user_id, name").in("user_id", ids),
    Promise.all(ids.map((id) => supabase.auth.admin.getUserById(id))),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.user_id, p.name as string | null]));
  const emails = new Map(ids.map((id, i) => [id, accounts[i].data.user?.email ?? null]));
  const person = (id: string | null) => ({ id, name: (id && names.get(id)) || null, email: (id && emails.get(id)) || null });

  const reports: AdminReport[] = data.map((r) => ({
    id: r.id,
    kind: r.kind,
    target_id: r.target_id,
    reason: r.reason,
    details: r.details,
    snapshot: r.snapshot,
    status: r.status,
    created_at: r.created_at,
    reported: person(r.reported_user_id),
    reporter: person(r.reporter_id),
    total_reports: r.reported_user_id ? data.filter((o) => o.reported_user_id === r.reported_user_id).length : 1,
  }));
  return NextResponse.json({ reports });
}

// Marks a report reviewed, or opens it again.
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const { id, status } = await req.json();
  if (!Number.isSafeInteger(id) || (status !== "open" && status !== "reviewed")) {
    return NextResponse.json({ error: "Invalid report update" }, { status: 400 });
  }
  const reviewed = status === "reviewed";
  const { error } = await supabase
    .from("reports")
    .update({ status, reviewed_at: reviewed ? new Date().toISOString() : null, reviewed_by: reviewed ? auth.user.id : null })
    .eq("id", id);
  if (error) return NextResponse.json({ error: "Failed to update report" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

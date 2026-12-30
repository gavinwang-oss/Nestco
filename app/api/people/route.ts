import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns first name and school for people the caller may see: anyone who has posted a
// listing or an open request, anyone they share a conversation with, and anyone they blocked. Uses the service
// role, so full names, emails and other profile fields must never be added to the response.
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const body = await req.json();
    const ids: string[] = Array.isArray(body?.ids)
      ? [...new Set<string>(body.ids.filter((id: unknown) => typeof id === "string" && UUID.test(id)))].slice(0, 50)
      : [];
    if (ids.length === 0) return NextResponse.json({ people: {} });

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const [listers, requesters, received, sent, blocked] = await Promise.all([
      admin.from("listings").select("user_id").in("user_id", ids),
      admin.from("requests").select("user_id").in("user_id", ids).eq("is_active", true).gt("expires_at", new Date().toISOString()),
      admin.from("messages").select("sender_id").eq("recipient_id", user.id).in("sender_id", ids),
      admin.from("messages").select("recipient_id").eq("sender_id", user.id).in("recipient_id", ids),
      admin.from("blocks").select("blocked_id").eq("blocker_id", user.id).in("blocked_id", ids),
    ]);
    const visible = new Set<string>([
      ...(listers.data ?? []).map((r) => r.user_id),
      ...(requesters.data ?? []).map((r) => r.user_id),
      ...(received.data ?? []).map((r) => r.sender_id),
      ...(sent.data ?? []).map((r) => r.recipient_id),
      ...(blocked.data ?? []).map((r) => r.blocked_id),
    ]);
    const allowed = ids.filter((id) => visible.has(id));

    const [{ data: profiles }, accounts] = await Promise.all([
      admin.from("profiles").select("user_id, name").in("user_id", allowed),
      Promise.all(allowed.map((id) => admin.auth.admin.getUserById(id))),
    ]);
    const names = new Map((profiles ?? []).map((p) => [p.user_id, p.name as string | null]));

    const people = Object.fromEntries(
      allowed.map((id, i) => {
        const account = accounts[i].data.user;
        const domain = account?.email_confirmed_at ? account.email?.split("@")[1]?.toLowerCase() : undefined;
        return [id, {
          name: names.get(id)?.trim().split(/\s+/)[0].slice(0, 40) || null,
          school: domain?.endsWith(".edu") ? domain : null,
        }];
      })
    );
    return NextResponse.json({ people });
  } catch (error) {
    console.error("People route failed:", error);
    return NextResponse.json({ error: "Couldn't load names." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/requireUser";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
// Never return the token: it is the key to the unsubscribe link
const SETTINGS = "message_emails, match_emails";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const { data, error } = await admin.from("email_preferences").select(SETTINGS).eq("user_id", auth.user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Couldn't load your email settings." }, { status: 500 });
  return NextResponse.json(data ?? { message_emails: true, match_emails: true }, { headers: { "Cache-Control": "no-store" } });
}

/** Turns one or both kinds of email on or off: { message_emails?: boolean, match_emails?: boolean } */
export async function PATCH(req: NextRequest) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const changes: Record<string, boolean> = {};
  for (const key of ["message_emails", "match_emails"]) {
    if (typeof body?.[key] === "boolean") changes[key] = body[key];
  }
  if (!Object.keys(changes).length) return NextResponse.json({ error: "Nothing to change." }, { status: 400 });
  const { data, error } = await admin.from("email_preferences")
    .upsert({ user_id: auth.user.id, ...changes }, { onConflict: "user_id" }).select(SETTINGS).single();
  if (error) return NextResponse.json({ error: "Couldn't save that. Please try again." }, { status: 500 });
  return NextResponse.json(data);
}

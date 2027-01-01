import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Turns off message emails (?type=messages) or match emails. Works without logging in, because
// mail apps call it directly. The token can do nothing else.
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!UUID.test(token)) return NextResponse.json({ error: "That link isn't valid." }, { status: 400 });
  const setting = req.nextUrl.searchParams.get("type") === "messages" ? "message_emails" : "match_emails";
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data, error } = await admin.from("email_preferences").update({ [setting]: false }).eq("token", token).select("user_id");
  if (error) return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  if (!data.length) return NextResponse.json({ error: "That link isn't valid." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

type Failure = { error: NextResponse };
const fail = (message: string, status: number): Failure => ({ error: NextResponse.json({ error: message }, { status }) });

/** Who is calling, and whether they are suspended. Routes normally want requireUser(). */
export async function getCaller(req: NextRequest): Promise<{ user: User; token: string; suspended: boolean } | Failure> {
  const header = req.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return fail("Please log in first.", 401);
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) return fail("Please log in first.", 401);

  const { data, error: suspensionError } = await admin
    .from("suspensions").select("user_id").eq("user_id", user.id).maybeSingle();
  if (suspensionError) {
    console.error("Suspension check failed:", suspensionError.message);
    return fail("Something went wrong. Please try again.", 503);
  }
  return { user, token, suspended: !!data };
}

/** Every route that acts for a signed-in user must start with this. */
export async function requireUser(req: NextRequest): Promise<{ user: User; token: string } | Failure> {
  const caller = await getCaller(req);
  if ("error" in caller) return caller;
  return caller.suspended ? fail("Your account is suspended.", 403) : caller;
}

import { NextRequest, NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { requireUser } from "@/lib/requireUser";

export async function requireAdmin(
  req: NextRequest
): Promise<{ user: { id: string; email: string } } | { error: NextResponse }> {
  const auth = await requireUser(req);
  if ("error" in auth) return auth;
  if (!auth.user.email || !isAdminEmail(auth.user.email)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user: { id: auth.user.id, email: auth.user.email } };
}

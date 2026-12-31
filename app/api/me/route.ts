import { NextRequest, NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { getCaller } from "@/lib/requireUser";

// What pages need to know about the signed-in user. This only decides what to show: admin
// routes and the database check for themselves.
export async function GET(req: NextRequest) {
  const caller = await getCaller(req);
  if ("error" in caller) return caller.error;
  return NextResponse.json(
    { admin: !caller.suspended && isAdminEmail(caller.user.email), suspended: caller.suspended },
    { headers: { "Cache-Control": "no-store" } }
  );
}

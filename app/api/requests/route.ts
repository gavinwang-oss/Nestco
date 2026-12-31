import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/requireUser";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if ("error" in auth) return auth.error;
    const { user } = auth;

    const { requestId } = await req.json();
    if (!requestId) return NextResponse.json({ error: "requestId is required" }, { status: 400 });

    const { error } = await supabase
      .from("requests")
      .delete()
      .eq("id", requestId)
      .eq("user_id", user.id);

    if (error) return NextResponse.json({ error: "Couldn't delete that request." }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("requests DELETE error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

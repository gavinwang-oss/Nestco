import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Deletes photos that no listing has used for 50 days. Vercel calls this once a day (vercel.json).
// It needs no login: it takes no input, returns nothing private, and only does work that is due.
export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { data: due, error } = await supabase.rpc("unused_photos_due");
  if (error) {
    console.error("Couldn't list unused photos:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  if (due.length) {
    const { error: removeError } = await supabase.storage.from("listing-photos").remove(due);
    if (removeError) {
      console.error("Couldn't delete unused photos:", removeError.message);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    console.log(`Deleted ${due.length} unused photos.`);
  }
  return NextResponse.json({ ok: true });
}

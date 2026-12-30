import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { berkeleyToday, matchesFilters, parseFilters } from "@/lib/listingFilters";

// Public: how many current listings match the given filters. This is the only listing
// information logged-out visitors can get, so it must never return more than a number.
export async function GET(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Unavailable." }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const { data, error } = await supabase
    .from("listings")
    .select("type, price, available_from, available_to, dwinelle_distance")
    .or(`available_to.is.null,available_to.gte.${berkeleyToday()}`);
  if (error) return NextResponse.json({ error: "Unavailable." }, { status: 503 });

  const filters = parseFilters(req.nextUrl.searchParams);
  return NextResponse.json({ count: data.filter((l) => matchesFilters(l, filters)).length });
}

import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { emailTime, sendOptionalEmail } from "@/lib/email";
import { hiddenUserIds, claimMatchScan, MAX_CANDIDATES } from "@/lib/matchLimits";
import { requireUser } from "@/lib/requireUser";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function parseScoreResponse(raw: string): { score?: unknown; reason?: unknown } {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try { return JSON.parse(cleaned); } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON found");
    return JSON.parse(match[0]);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if ("error" in auth) return auth.error;
    const { user } = auth;

    const { requestId } = await req.json();
    if (!requestId) return NextResponse.json({ error: "requestId is required" }, { status: 400 });

    const { data: request, error: reqError } = await supabase
      .from("requests").select("*").eq("id", requestId).single();
    if (reqError || !request) return NextResponse.json({ error: "Request not found" }, { status: 404 });
    if (request.user_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    if (!(await claimMatchScan(supabase, user.id))) {
      return NextResponse.json({ error: "Daily matching limit reached" }, { status: 429 });
    }
    const blocked = await hiddenUserIds(supabase, user.id);

    const { data: currentListings } = await supabase
      .from("listings")
      .select("*")
      .or(`available_to.is.null,available_to.gte.${new Date().toISOString().split("T")[0]}`)
      .neq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(MAX_CANDIDATES);

    const listings = (currentListings ?? []).filter((l) => !blocked.has(l.user_id));
    if (listings.length === 0) return NextResponse.json({ matched: 0, listingIds: [] });

    const requestDescription = `
User request description: ${request.description}
Max price: ${request.max_price ? `$${request.max_price}/mo` : "Not specified"}
Room types wanted: ${request.room_types?.length ? request.room_types.join(", ") : "Any"}
Gender preference: ${request.gender_preference || "Any"}
Wants furnished: ${request.furnished != null ? (request.furnished ? "Yes" : "No") : "Not specified"}
Wants utilities included: ${request.utilities_included != null ? (request.utilities_included ? "Yes" : "No") : "Not specified"}
Available from: ${request.available_from || "Not specified"}
Max walk to campus (minutes): ${request.max_walk_minutes || "Not specified"}
Pets required: ${request.pets != null ? (request.pets ? "Yes" : "No") : "Not specified"}
`.trim();

    const scoreResults = await Promise.all(
      listings.map(async (listing) => {
        const listingDescription = `
Address: ${listing.address}
Type: ${listing.type}
Price: $${listing.price}/mo${listing.utilities_included ? " (utilities included)" : ""}
Available from: ${listing.available_from}${listing.available_to ? ` to ${listing.available_to}` : ""}
Furnished: ${listing.furnished ? "Yes" : "No"}
Pets allowed: ${listing.pets ? "Yes" : "No"}
Gender preference: ${listing.gender_preference}
Walk to campus: ${listing.dwinelle_distance ? `${listing.dwinelle_distance} minutes` : "Unknown"}
Description: ${listing.description}
`.trim();

        try {
          const response = await client.messages.create({
            model: "claude-haiku-4-5",
            max_tokens: 256,
            system: "You are scoring a listing against a user's housing request. Return a JSON object with { score: number (0-100), reason: string (1 sentence) }. Return ONLY the raw JSON, no markdown, no code blocks.",
            messages: [{ role: "user", content: `Listing:\n${listingDescription}\n\nRequest:\n${requestDescription}` }],
          });

          const raw = response.content[0].type === "text" ? response.content[0].text : "{}";
          const parsed = parseScoreResponse(raw);
          const score = typeof parsed.score === "number" ? parsed.score : 0;
          const reason = typeof parsed.reason === "string" ? parsed.reason : "";
          return { listing, score, reason };
        } catch (err) {
          console.error(`Error scoring listing ${listing.id}:`, err);
          return null;
        }
      })
    );

    const matches: { listingId: number; score: number; reason: string }[] = [];

    await Promise.all(
      scoreResults.map(async (result) => {
        if (!result || result.score < 65) return;
        const { listing, score, reason } = result;
        matches.push({ listingId: listing.id, score, reason });

        const { error: notifyError } = await supabase.from("notifications").insert({
          user_id: listing.user_id,
          type: "request_match",
          listing_id: listing.id,
          request_id: request.id,
          score: Math.round(score),
          reason,
          read: false,
        });
        if (notifyError) return; // already notified about this pair

        await sendOptionalEmail(supabase, listing.user_id, "match_emails", {
          subject: `A student is looking for a place like yours on Nestco (${emailTime()})`,
          heading: "Someone is looking for a place like yours",
          lines: [`A new housing request matches your listing at ${listing.address}.`, reason],
          button: { label: "View request", path: "/requests" },
          why: "You're receiving this because you posted a listing on Nestco.",
        });
      })
    );

    return NextResponse.json({ matched: matches.length, listingIds: matches.map((m) => m.listingId) });
  } catch (error) {
    console.error("match-listings error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

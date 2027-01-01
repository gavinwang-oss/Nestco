import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/admin";
import { emailTime, sendOptionalEmail } from "@/lib/email";
import { hiddenUserIds, claimMatchScan, MAX_CANDIDATES } from "@/lib/matchLimits";
import { requireUser } from "@/lib/requireUser";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Service-role client only used after ownership is verified
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

type ScoreResponse = {
  score?: unknown;
  reason?: unknown;
};

function parseScoreResponse(raw: string): ScoreResponse {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try {
    return JSON.parse(cleaned) as ScoreResponse;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON found");
    return JSON.parse(match[0]) as ScoreResponse;
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if ("error" in auth) return auth.error;
    const { user } = auth;

    const { listingId } = await req.json();

    if (!listingId) {
      return NextResponse.json({ error: "listingId is required" }, { status: 400 });
    }

    const { data: listing, error: listingError } = await supabase
      .from("listings")
      .select("*")
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    // Verify the caller owns the listing, or is an admin who posted it for them
    if (listing.user_id !== user.id && !isAdminEmail(user.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!(await claimMatchScan(supabase, listing.user_id))) {
      return NextResponse.json({ error: "Daily matching limit reached" }, { status: 429 });
    }
    const blocked = await hiddenUserIds(supabase, listing.user_id);

    const { data: openRequests, error: requestsError } = await supabase
      .from("requests")
      .select("*")
      .eq("is_active", true)
      .gt("expires_at", new Date().toISOString())
      .neq("user_id", listing.user_id)
      .order("created_at", { ascending: false })
      .limit(MAX_CANDIDATES);

    if (requestsError) {
      return NextResponse.json({ error: "Failed to fetch requests" }, { status: 500 });
    }

    const requests = (openRequests ?? []).filter((r) => !blocked.has(r.user_id));
    if (requests.length === 0) {
      return NextResponse.json({ matched: 0 });
    }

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

    const scoreResults = await Promise.all(
      requests.map(async (request) => {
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

        try {
          const response = await client.messages.create({
            model: "claude-haiku-4-5",
            max_tokens: 256,
            system: "You are scoring a new listing against a user's housing request. Return a JSON object with { score: number (0-100), reason: string (1 sentence) }. Score based on how well the listing matches the request description and criteria. Return ONLY the raw JSON, no markdown, no code blocks.",
            messages: [{ role: "user", content: `Listing:\n${listingDescription}\n\nRequest:\n${requestDescription}` }],
          });

          const raw = response.content[0].type === "text" ? response.content[0].text : "{}";
          const parsed = parseScoreResponse(raw);
          const score = typeof parsed.score === "number" ? parsed.score : 0;
          const reason = typeof parsed.reason === "string" ? parsed.reason : "";
          return { request, score, reason };
        } catch (err) {
          console.error(`Error scoring request ${request.id}:`, err);
          return null;
        }
      })
    );

    let matchedCount = 0;

    await Promise.all(
      scoreResults.map(async (result) => {
        if (!result || result.score < 65) return;
        const { request, score, reason } = result;
        matchedCount++;

        const { error: notifyError } = await supabase.from("notifications").insert({
          user_id: request.user_id,
          type: "listing_match",
          listing_id: listing.id,
          request_id: request.id,
          score: Math.round(score),
          reason,
          read: false,
        });
        if (notifyError) return; // already notified about this pair

        await sendOptionalEmail(supabase, request.user_id, "match_emails", {
          subject: `New listing match on Nestco: ${listing.address} (${emailTime()})`,
          heading: "New listing match",
          lines: [`A new listing matches your housing request: ${listing.address}`, reason],
          button: { label: "View listing", path: `/?listing=${listing.id}` },
          why: "You're receiving this because you posted a housing request on Nestco.",
        });
      })
    );

    return NextResponse.json({ matched: matchedCount });
  } catch (error: unknown) {
    console.error("match-requests error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { emailTime, sendEmail } from "@/lib/email";
import { requireUser } from "@/lib/requireUser";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if ("error" in auth) return auth.error;
    const { user } = auth;

    const { recipient_id, listing_id } = await req.json() as {
      recipient_id: string;
      listing_id: number;
    };

    if (!recipient_id || !listing_id) {
      return NextResponse.json({ error: "Missing fields." }, { status: 400 });
    }

    // Don't notify yourself
    if (recipient_id === user.id) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const serviceClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Only email about messages the caller really sent, and only once per message
    const { data: unsent } = await serviceClient
      .from("messages")
      .update({ notified_at: new Date().toISOString() })
      .eq("sender_id", user.id)
      .eq("recipient_id", recipient_id)
      .eq("listing_id", listing_id)
      .is("notified_at", null)
      .select("id");
    if (!unsent?.length) return NextResponse.json({ ok: true }, { status: 200 });

    const { data: listing } = await serviceClient
      .from("listings").select("title, address").eq("id", listing_id).single();

    const { data: senderProfile } = await serviceClient
      .from("profiles").select("name").eq("user_id", user.id).maybeSingle();
    const senderName = senderProfile?.name?.trim().split(/\s+/)[0] || "Someone";

    // Look up recipient email
    const { data: { user: recipient } } = await serviceClient.auth.admin.getUserById(recipient_id);
    if (!recipient?.email) return NextResponse.json({ ok: true }, { status: 200 });

    const listingLabel = listing?.title ?? listing?.address ?? `Listing #${listing_id}`;
    await sendEmail({
      to: recipient.email,
      subject: `${senderName} messaged you on Nestco (${emailTime()})`,
      heading: "New message",
      lines: [`${senderName} sent you a message about ${listingLabel}.`],
      button: { label: "View message", path: "/inbox" },
      why: "You're receiving this because someone messaged you on Nestco.",
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to send notification." }, { status: 500 });
  }
}

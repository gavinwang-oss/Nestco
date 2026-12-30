import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { escapeHtml } from "@/lib/escapeHtml";
import { REPORT_REASONS, type ReportKind, type ReportReason } from "@/lib/reports";
import { supabase } from "@/lib/supabase";

const REPORTS_PER_DAY = 10;
const SUPPORT_EMAIL = "support@nestco.ai";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: ReportKind[] = ["listing", "request", "conversation"];

// Saves a report for the admin page and emails a summary to support.
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

    const body = await req.json();
    const kind = body?.kind as ReportKind;
    const targetId = body?.target_id;
    const reason = body?.reason as ReportReason;
    const details = typeof body?.details === "string" ? body.details.trim() : "";
    if (!KINDS.includes(kind) || !Number.isSafeInteger(targetId) || targetId <= 0 || !Object.hasOwn(REPORT_REASONS, reason)) {
      return NextResponse.json({ error: "Choose a reason and try again." }, { status: 400 });
    }
    if (details.length > 2000) {
      return NextResponse.json({ error: "Keep the details under 2,000 characters." }, { status: 400 });
    }

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Work out who is being reported from the record itself, never from the request body,
    // except in a conversation, where the reporter must really have messages with them.
    let reportedId: string | null = null;
    let snapshot = "";
    if (kind === "request") {
      const { data } = await admin.from("requests").select("user_id, description").eq("id", targetId).maybeSingle();
      reportedId = data?.user_id ?? null;
      snapshot = data?.description ?? "";
    } else {
      const { data: listing } = await admin
        .from("listings").select("user_id, title, address, type, price, description, photos").eq("id", targetId).maybeSingle();
      if (listing) {
        snapshot = [listing.title, listing.address, `${listing.type}, $${listing.price}/mo`].filter(Boolean).join("\n");
      }
      if (kind === "listing") {
        reportedId = listing?.user_id ?? null;
        if (listing) snapshot += `\n\n${listing.description}\n\nPhotos: ${listing.photos.length}`;
      } else if (typeof body.user_id === "string" && UUID.test(body.user_id)) {
        const other = body.user_id.toLowerCase();
        const { data: messages } = await admin
          .from("messages")
          .select("sender_id, content, created_at")
          .eq("listing_id", targetId)
          .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`)
          .order("created_at", { ascending: false })
          .limit(10);
        if (messages?.length) {
          reportedId = other;
          snapshot += "\n\nLast messages:\n" + messages.reverse()
            .map((m) => `${m.sender_id === user.id ? "Reporter" : "Reported"}: ${m.content}`).join("\n");
        }
      }
    }
    if (!reportedId) return NextResponse.json({ error: "That's no longer available." }, { status: 404 });
    if (reportedId === user.id) return NextResponse.json({ error: "You can't report yourself." }, { status: 400 });

    const { data: withinLimit, error: limitError } = await admin.rpc("use_daily_quota", {
      p_user_id: user.id, p_action: "report", p_limit: REPORTS_PER_DAY,
    });
    if (limitError) throw limitError;
    if (withinLimit !== true) {
      return NextResponse.json({ error: `You've reached today's report limit. Email ${SUPPORT_EMAIL} instead.` }, { status: 429 });
    }

    const { data: report, error: insertError } = await admin
      .from("reports")
      .insert({ reporter_id: user.id, reported_user_id: reportedId, kind, target_id: targetId, reason, details, snapshot })
      .select("id")
      .single();
    if (insertError?.code === "23505") return NextResponse.json({ ok: true }); // already reported and still open
    if (insertError) throw insertError;

    // The report is saved, so a failed email must not look like a failed report
    try {
      const [{ data: profile }, { data: account }] = await Promise.all([
        admin.from("profiles").select("name").eq("user_id", reportedId).maybeSingle(),
        admin.auth.admin.getUserById(reportedId),
      ]);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://www.nestco.ai";
      const row = (label: string, value: string) =>
        `<p style="margin:0 0 12px"><strong>${label}</strong><br>${escapeHtml(value).replace(/\n/g, "<br>")}</p>`;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Nestco <noreply@nestco.ai>",
          to: SUPPORT_EMAIL,
          subject: `Report #${report.id}: ${REPORT_REASONS[reason]}`,
          html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;font-size:14px;color:#222;line-height:1.5">
            <h1 style="font-size:18px">New ${kind} report</h1>
            ${row("Reason", REPORT_REASONS[reason])}
            ${row("Details from the reporter", details || "None given")}
            ${row("Reported person", `${profile?.name?.trim() || "No name"} (${account.user?.email ?? "no email"})`)}
            ${row("Reported by", user.email ?? "Unknown")}
            ${row("What was reported", snapshot.slice(0, 3000))}
            <p><a href="${appUrl}/admin?tab=reports">Review on the admin page</a></p>
          </div>`,
        }),
      });
      if (!res.ok) console.error(`Report ${report.id} email failed:`, res.status, await res.text());
    } catch (error) {
      console.error(`Report ${report.id} email failed:`, error);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Report failed:", error);
    return NextResponse.json({ error: "Your report couldn't be sent. Please try again." }, { status: 500 });
  }
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeHtml } from "@/lib/escapeHtml";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://www.nestco.ai";
export const SUPPORT_EMAIL = "support@nestco.ai";

type Email = {
  to: string;
  subject: string;
  heading: string;
  lines: string[]; // plain text; escaped here
  button: { label: string; path: string };
  why: string; // why they are getting this
  unsubscribe?: string; // the query string for the "Stop these emails" link
};

/**
 * The time in Berkeley, to put in the subject of emails someone can get repeatedly. Gmail groups
 * emails with the same subject and hides the parts that repeat, including the button.
 */
export function emailTime() {
  return new Date().toLocaleString("en-US", {
    timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

/** Sends one email through Resend. Returns false, and logs why, if it wasn't accepted. */
export async function sendEmail({ to, subject, heading, lines, button, why, unsubscribe: query }: Email): Promise<boolean> {
  const link = APP_URL + button.path;
  const unsubscribe = query ? `${APP_URL}/unsubscribe?${query}` : null;
  const paragraphs = lines
    .map((line) => `<p style="font-size:15px;color:#555;margin:0 0 12px;line-height:1.5">${escapeHtml(line).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:40px 24px;background:#fff">
  <table cellpadding="0" cellspacing="0" style="margin-bottom:32px"><tr>
    <td style="width:32px;height:32px;background:#000;border-radius:8px;text-align:center;vertical-align:middle"><span style="color:#fff;font-size:14px;font-weight:700;line-height:32px">N</span></td>
    <td style="padding-left:10px;font-size:17px;font-weight:600;color:#111;vertical-align:middle">nestco</td>
  </tr></table>
  <h1 style="font-size:22px;font-weight:700;color:#0f0f0f;margin:0 0 8px">${escapeHtml(heading)}</h1>
  ${paragraphs}
  <a href="${link}" style="display:inline-block;margin-top:16px;background:#000;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:100px">${escapeHtml(button.label)}</a>
  <p style="font-size:12px;color:#767676;margin-top:40px;line-height:1.6">${escapeHtml(why)}<br>
    <a href="${APP_URL}" style="color:#767676">nestco.ai</a>${unsubscribe ? ` · <a href="${escapeHtml(unsubscribe)}" style="color:#767676">Stop these emails</a>` : ""}</p>
</div>`;
  // Spam filters mark down emails that have no plain-text version
  const text = [heading, ...lines, `${button.label}: ${link}`, why, unsubscribe && `Stop these emails: ${unsubscribe}`]
    .filter(Boolean).join("\n\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Nestco <noreply@nestco.ai>",
        reply_to: SUPPORT_EMAIL,
        to, html, text,
        subject: subject.replace(/\s+/g, " ").slice(0, 200), // a line break would get the email refused
        headers: {
          "X-Entity-Ref-ID": crypto.randomUUID(), // asks Gmail not to group this with similar emails
          ...(unsubscribe && {
            "List-Unsubscribe": `<${APP_URL}/api/unsubscribe?${query}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          }),
        },
      }),
    });
    if (!res.ok) console.error("Email failed:", res.status, await res.text());
    return res.ok;
  } catch (error) {
    console.error("Email failed:", error);
    return false;
  }
}

/** Sends an email people can turn off, unless they did. The setting is its column in email_preferences. */
export async function sendOptionalEmail(
  admin: SupabaseClient, userId: string, setting: "message_emails" | "match_emails", email: Omit<Email, "to" | "unsubscribe">
) {
  await admin.from("email_preferences").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  const [{ data: prefs, error }, { data: account }] = await Promise.all([
    admin.from("email_preferences").select("token, message_emails, match_emails").eq("user_id", userId).maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);
  if (error) console.error("Email not sent, couldn't read preferences:", error.message);
  if (!prefs?.[setting] || !account.user?.email) return;
  const unsubscribe = `token=${prefs.token}${setting === "message_emails" ? "&type=messages" : ""}`;
  await sendEmail({ ...email, to: account.user.email, unsubscribe });
}

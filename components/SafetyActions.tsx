"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { REPORT_REASONS, type ReportKind, type ReportReason } from "@/lib/reports";

/** "Report" and "Block" links for another person's listing, request or conversation. */
export default function SafetyActions({
  userId,
  name,
  kind,
  targetId,
  onBlocked,
}: {
  userId: string;
  name: string | null;
  kind: ReportKind;
  targetId: number;
  onBlocked: () => void;
}) {
  const [open, setOpen] = useState<"report" | "reported" | "block" | null>(null);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const person = name ?? "this person";

  const show = (next: typeof open) => { setError(""); setOpen(next); };

  const sendReport = async () => {
    if (!reason) { setError("Choose a reason."); return; }
    setBusy(true);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ kind, target_id: targetId, user_id: userId, reason, details }),
      });
      if (!res.ok) {
        setError((await res.json()).error ?? "Your report couldn't be sent. Please try again.");
        return;
      }
      setReason("");
      setDetails("");
      show("reported");
    } catch {
      setError("Your report couldn't be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const block = async () => {
    setBusy(true);
    setError("");
    const { error: blockError } = await supabase.from("blocks").insert({ blocked_id: userId });
    setBusy(false);
    if (blockError && blockError.code !== "23505") { // 23505: already blocked
      setError(`Couldn't block ${person}. Please try again.`);
      return;
    }
    setOpen(null);
    onBlocked();
  };

  const link = "text-xs text-gray-500 hover:text-gray-900 underline underline-offset-2 cursor-pointer";
  const primary = "flex-1 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 cursor-pointer disabled:opacity-50";
  const secondary = "flex-1 py-2.5 border border-gray-200 text-sm font-semibold rounded-full hover:bg-gray-50 cursor-pointer";

  return (
    <>
      <span className="inline-flex gap-3">
        <button type="button" onClick={() => show("report")} className={link}>Report</button>
        <button type="button" onClick={() => show("block")} className={link}>Block</button>
      </span>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40"
          onClick={(e) => { if (e.target === e.currentTarget && !busy) setOpen(null); }}
          onKeyDown={(e) => { if (e.key === "Escape" && !busy) setOpen(null); }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="safety-title" className="w-full max-w-sm bg-white rounded-3xl shadow-xl p-6 text-left">
            {open === "report" && (
              <>
                <h2 id="safety-title" className="text-lg font-bold text-gray-950">Report this {kind}</h2>
                <p className="text-sm text-gray-500 mt-1 mb-4">
                  {kind === "conversation"
                    ? "We'll review it along with your last 10 messages here."
                    : "We'll review it."} {name ?? "They"} won&apos;t be told who reported them.
                </p>
                <label htmlFor="report-reason" className="text-xs font-medium text-gray-500 block mb-1">Reason</label>
                <select
                  id="report-reason"
                  autoFocus
                  value={reason}
                  onChange={(e) => { setReason(e.target.value as ReportReason); setError(""); }}
                  className="w-full h-11 px-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 mb-3"
                >
                  <option value="" disabled>Choose a reason</option>
                  {Object.entries(REPORT_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <label htmlFor="report-details" className="text-xs font-medium text-gray-500 block mb-1">What happened? (optional)</label>
                <textarea
                  id="report-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 resize-none"
                />
                {error && <p role="alert" className="text-xs text-red-500 mt-2">{error}</p>}
                <div className="flex gap-2 mt-4">
                  <button type="button" onClick={() => setOpen(null)} className={secondary}>Cancel</button>
                  <button type="button" onClick={sendReport} disabled={busy} className={primary}>{busy ? "Sending..." : "Send report"}</button>
                </div>
              </>
            )}
            {open === "reported" && (
              <>
                <h2 id="safety-title" className="text-lg font-bold text-gray-950">Report sent</h2>
                <p className="text-sm text-gray-500 mt-1 mb-4">Thanks. Our team will review it. You can also block {person} so they can&apos;t contact you.</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => show("block")} className={secondary}>Block</button>
                  <button type="button" autoFocus onClick={() => setOpen(null)} className={primary}>Done</button>
                </div>
              </>
            )}
            {open === "block" && (
              <>
                <h2 id="safety-title" className="text-lg font-bold text-gray-950">Block {person}?</h2>
                <p className="text-sm text-gray-500 mt-1 mb-4">
                  You won&apos;t be able to message each other or see each other&apos;s listings and requests. They won&apos;t be told. You can unblock them from your profile.
                </p>
                {error && <p role="alert" className="text-xs text-red-500 mb-3">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" autoFocus onClick={() => setOpen(null)} className={secondary}>Cancel</button>
                  <button type="button" onClick={block} disabled={busy} className={primary}>{busy ? "Blocking..." : "Block"}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { REPORT_REASONS, type AdminReport } from "@/lib/reports";

export default function AdminReports({
  reports,
  liveListingIds,
  onSetStatus,
  onRemoveListing,
  suspendedIds,
  adminIds,
  onSuspend,
}: {
  reports: AdminReport[];
  liveListingIds: Set<number>;
  onSetStatus: (id: number, status: AdminReport["status"]) => Promise<void>;
  onRemoveListing: (listingId: number) => Promise<void>;
  suspendedIds: Set<string>;
  adminIds: Set<string>;
  onSuspend: (id: string, label: string) => Promise<void>;
}) {
  const [showReviewed, setShowReviewed] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const shown = reports.filter((r) => (r.status === "reviewed") === showReviewed);
  const person = (p: AdminReport["reported"]) => [p.name, p.email].filter(Boolean).join(" · ") || "Deleted account";
  const act = async (id: number, action: () => Promise<void>) => {
    setBusy(id);
    await action();
    setBusy(null);
  };
  const button = "px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg hover:border-gray-400 disabled:opacity-50 cursor-pointer";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">{shown.length} {showReviewed ? "reviewed" : "open"}</p>
        <button onClick={() => setShowReviewed((v) => !v)} className={button}>{showReviewed ? "Show open" : "Show reviewed"}</button>
      </div>
      {shown.length === 0 && (
        <p className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-400">
          {showReviewed ? "No reviewed reports." : "No open reports."}
        </p>
      )}
      <div className="flex flex-col gap-4">
        {shown.map((r) => {
          const listingIsLive = r.kind !== "request" && liveListingIds.has(r.target_id);
          return (
            <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-sm font-semibold text-gray-900">
                  {REPORT_REASONS[r.reason]} <span className="font-normal text-gray-500">({r.kind})</span>
                </h3>
                <p className="text-xs text-gray-400 flex-shrink-0">#{r.id} · {new Date(r.created_at).toLocaleString()}</p>
              </div>
              <dl className="mt-3 text-sm text-gray-700 space-y-1">
                <div><dt className="inline text-gray-400">Reported: </dt><dd className="inline break-words">{person(r.reported)}{r.total_reports > 1 && <span className="text-red-600"> · {r.total_reports} reports in total</span>}</dd></div>
                <div><dt className="inline text-gray-400">Reported by: </dt><dd className="inline break-words">{person(r.reporter)}</dd></div>
                {r.details && <div><dt className="inline text-gray-400">Details: </dt><dd className="inline whitespace-pre-line break-words">{r.details}</dd></div>}
              </dl>
              {r.snapshot && (
                <details className="mt-3">
                  <summary className="text-xs text-gray-500 cursor-pointer">What was reported</summary>
                  <p className="mt-2 p-3 bg-gray-50 rounded-lg text-xs text-gray-700 whitespace-pre-line break-words">{r.snapshot}</p>
                </details>
              )}
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  disabled={busy === r.id}
                  onClick={() => act(r.id, () => onSetStatus(r.id, r.status === "open" ? "reviewed" : "open"))}
                  className={button}
                >
                  {r.status === "open" ? "Mark reviewed" : "Reopen"}
                </button>
                {listingIsLive && (
                  <>
                    <Link href={`/?listing=${r.target_id}`} className={button}>View listing</Link>
                    <button disabled={busy === r.id} onClick={() => act(r.id, () => onRemoveListing(r.target_id))} className={`${button} text-red-600`}>Remove listing</button>
                  </>
                )}
                {r.reported.id && (suspendedIds.has(r.reported.id) ? (
                  <span className="px-3 py-1.5 text-xs text-red-600">Suspended</span>
                ) : !adminIds.has(r.reported.id) && (
                  <button disabled={busy === r.id} onClick={() => act(r.id, () => onSuspend(r.reported.id!, person(r.reported)))} className={`${button} text-red-600`}>Suspend person</button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

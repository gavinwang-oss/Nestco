"use client";

import { useState } from "react";
import type { AdminUser } from "@/lib/adminUsers";

export default function AdminUsers({
  users,
  onSetSuspended,
}: {
  users: AdminUser[];
  onSetSuspended: (id: string, label: string, suspended: boolean) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [onlySuspended, setOnlySuspended] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const q = search.trim().toLowerCase();
  const shown = users.filter(
    (u) => (!onlySuspended || u.suspension) && (!q || `${u.name ?? ""} ${u.email ?? ""}`.toLowerCase().includes(q))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          aria-label="Search users"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-48 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-black/5"
        />
        <label className="flex items-center gap-2 text-xs text-gray-600">
          <input type="checkbox" checked={onlySuspended} onChange={(e) => setOnlySuspended(e.target.checked)} />
          Suspended only
        </label>
        <span className="text-xs text-gray-500">{shown.length} user{shown.length === 1 ? "" : "s"}</span>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
        {shown.length === 0 && <p className="p-8 text-center text-sm text-gray-400">No users found.</p>}
        {shown.map((u) => (
          <div key={u.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 break-words">
                {u.name?.trim() || "No name"} <span className="font-normal text-gray-500">{u.email}</span>
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Joined {new Date(u.created_at).toLocaleDateString()} · {u.listings} listing{u.listings === 1 ? "" : "s"}
                {!u.logged_in && <span className="text-amber-700"> · hasn&apos;t logged in yet</span>}
                {u.reports > 0 && <span className="text-red-600"> · reported {u.reports} time{u.reports === 1 ? "" : "s"}</span>}
              </p>
              {u.suspension && (
                <p className="text-xs text-red-600 mt-0.5 break-words">
                  Suspended {new Date(u.suspension.created_at).toLocaleDateString()}{u.suspension.reason && `: ${u.suspension.reason}`}
                </p>
              )}
            </div>
            {u.admin ? (
              <span className="text-xs text-gray-400 flex-shrink-0">Admin</span>
            ) : (
              <button
                disabled={busy === u.id}
                onClick={async () => {
                  setBusy(u.id);
                  await onSetSuspended(u.id, u.email ?? "this user", !u.suspension);
                  setBusy(null);
                }}
                className={`flex-shrink-0 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg hover:border-gray-400 disabled:opacity-50 cursor-pointer ${u.suspension ? "text-gray-700" : "text-red-600"}`}
              >
                {u.suspension ? "Lift suspension" : "Suspend"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

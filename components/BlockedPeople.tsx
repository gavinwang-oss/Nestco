"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fetchPeople, type Person } from "@/lib/people";

/** People you have blocked, with a way to unblock them. Shows nothing if there are none. */
export default function BlockedPeople() {
  const [ids, setIds] = useState<string[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("blocks").select("blocked_id").order("created_at", { ascending: false }).then(({ data }) => {
      const blocked = (data ?? []).map((b) => b.blocked_id as string);
      setIds(blocked);
      fetchPeople(blocked).then(setPeople);
    });
  }, []);

  const unblock = async (id: string) => {
    setError("");
    const { error: deleteError } = await supabase.from("blocks").delete().eq("blocked_id", id);
    if (deleteError) { setError("Couldn't unblock them. Please try again."); return; }
    setIds((prev) => prev.filter((i) => i !== id));
  };

  if (ids.length === 0) return null;
  return (
    <div className="mt-4 bg-white rounded-3xl border border-black/[0.06] shadow-sm p-6">
      <h2 className="text-sm font-semibold text-gray-950 mb-3">Blocked people</h2>
      <ul className="flex flex-col gap-3">
        {ids.map((id) => (
          <li key={id} className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-700 truncate">
              {people[id]?.name ?? "A student"}{people[id]?.school && <span className="text-gray-400"> · {people[id].school}</span>}
            </span>
            <button type="button" onClick={() => unblock(id)} className="text-xs font-semibold text-gray-900 hover:underline cursor-pointer">Unblock</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-xs text-red-500 mt-3">{error}</p>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Settings = { message_emails: boolean; match_emails: boolean };

const OPTIONS: { key: keyof Settings; label: string; on: string; off: string }[] = [
  {
    key: "message_emails", label: "New messages",
    on: "We email you each time someone messages you.",
    off: "Off. Check your inbox on Nestco so you don't miss a message.",
  },
  {
    key: "match_emails", label: "Matches",
    on: "We email you when a listing or request fits yours.",
    off: "Off. You won't be emailed about matches.",
  },
];

async function call(method: "GET" | "PATCH", body?: Partial<Settings>): Promise<Settings> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/email-preferences", {
    method,
    headers: { Authorization: `Bearer ${session?.access_token}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error();
  return res.json();
}

/** Switches for the emails people can turn off. Each one saves as soon as it is clicked. */
export default function EmailSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    call("GET").then(setSettings, () => setError("Couldn't load your email settings. Reload the page to try again."));
  }, []);

  const toggle = async (key: keyof Settings) => {
    if (!settings) return;
    setSaving(true);
    setError("");
    try {
      setSettings(await call("PATCH", { [key]: !settings[key] }));
    } catch {
      setError("Couldn't save that. Please try again.");
    }
    setSaving(false);
  };

  return (
    <div className="mt-4 bg-white rounded-3xl border border-black/[0.06] shadow-sm p-6">
      <h2 className="text-sm font-semibold text-gray-950 mb-3">Email notifications</h2>
      {settings && (
        <ul className="flex flex-col gap-4">
          {OPTIONS.map(({ key, label, on, off }) => (
            <li key={key} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-gray-700">{label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{settings[key] ? on : off}</p>
              </div>
              <button
                type="button" role="switch" aria-checked={settings[key]} aria-label={`Email me about ${label.toLowerCase()}`}
                onClick={() => toggle(key)} disabled={saving}
                className={`relative w-11 h-6 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${settings[key] ? "bg-black" : "bg-gray-300"}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${settings[key] ? "translate-x-5" : ""}`} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-xs text-red-500 mt-3">{error}</p>}
    </div>
  );
}

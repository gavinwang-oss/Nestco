"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// This page is intentionally local-only. In production the API returns 404.
export default function DevLoginPage() {
  const router = useRouter();
  const [emails, setEmails] = useState<string[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dev-login").then((r) => (r.ok ? r.json() : null)).then((d) => setEmails(d?.emails ?? []));
  }, []);

  async function logIn(email: string) {
    setLoading(email);
    setError(null);
    try {
      const res = await fetch("/api/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      const { error: loginError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: data.token });
      if (loginError) throw loginError;
      router.push("/");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(null);
    }
  }

  if (emails.length === 0) return null;

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#F4F2EC" }}>
      <div className="bg-white rounded-2xl shadow-sm border border-black/[0.06] p-8 w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-7 h-7 bg-black rounded-md flex items-center justify-center">
            <span className="text-white text-xs font-bold">N</span>
          </div>
          <span className="text-base font-semibold text-gray-900">Dev login</span>
        </div>

        <p className="text-sm text-gray-500 mb-5">
          Click an account to log in here. No email needed.
        </p>

        <div className="flex flex-col gap-2">
          {emails.map((email) => (
            <button
              key={email}
              onClick={() => logIn(email)}
              disabled={loading !== null}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-medium bg-black/[0.05] hover:bg-black/[0.09] text-gray-800 transition-colors disabled:opacity-50 text-left"
            >
              {loading === email ? "Logging in..." : email}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 text-sm text-red-500">{error}</p>
        )}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { safeNextPath } from "@/lib/nextPath";

// Emails a magic link that signs you in (or up) and returns you to `next`.
export default function LoginForm({ next = "/", buttonLabel = "Send magic link" }: { next?: string; buttonLabel?: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const address = email.trim().toLowerCase();
    if (!address.endsWith(".edu")) {
      setError("A .edu email is required.");
      return;
    }
    setLoading(true);
    try {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: address,
        options: {
          emailRedirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`,
          shouldCreateUser: true,
        },
      });
      if (otpError) {
        const isRateLimit = otpError.message.toLowerCase().includes("rate") || otpError.status === 429;
        // Each address has to wait a minute between links. Otherwise the whole site is sending too many.
        const wait = otpError.message.match(/after (\d+) second/)?.[1];
        setError(
          wait ? `A login link was requested for this email less than a minute ago. Check your inbox and spam, or try again in ${wait} seconds.`
          : isRateLimit ? "We can't send more login emails right now. Please try again in a few minutes."
          : otpError.message
        );
        return;
      }
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center py-2" role="status">
        <h2 className="text-lg font-bold text-gray-950 mb-1">Check your email</h2>
        <p className="text-sm text-gray-500">
          We sent a sign-in link to <span className="text-gray-800 font-medium break-all">{email.trim()}</span>.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <input
        type="email"
        aria-label="School email"
        autoComplete="email"
        value={email}
        onChange={(e) => { setEmail(e.target.value); setError(""); }}
        placeholder="you@university.edu"
        required
        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-black/10"
      />
      {error && <p role="alert" className="text-red-500 text-xs text-left">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-all cursor-pointer disabled:opacity-60"
      >
        {loading ? "Sending..." : buttonLabel}
      </button>
      <p className="text-xs text-gray-500 text-center leading-relaxed">
        By continuing, you confirm you&apos;re 18 or older and agree to our{" "}
        <Link href="/tos" target="_blank" className="underline underline-offset-2 text-gray-700">Terms</Link> and{" "}
        <Link href="/privacy" target="_blank" className="underline underline-offset-2 text-gray-700">Privacy Policy</Link>.
      </p>
    </form>
  );
}

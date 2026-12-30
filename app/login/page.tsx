"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { safeNextPath } from "@/lib/nextPath";

function LoginWithNext() {
  return <LoginForm next={safeNextPath(useSearchParams().get("next"))} />;
}

export default function Login() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6"
      style={{ backgroundColor: "#F4F2EC" }}
    >
      <div className="w-full max-w-sm bg-white rounded-3xl border border-black/[0.06] shadow-sm p-8">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
            <span className="text-white text-sm font-bold tracking-tight">N</span>
          </div>
          <span className="text-xl font-semibold tracking-tight text-gray-900">nestco</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-950 mb-1">Sign in or sign up</h1>
        <p className="text-sm text-gray-400 mb-6">Enter your .edu email and we&apos;ll send a magic link. New here? This creates your account.</p>
        <Suspense>
          <LoginWithNext />
        </Suspense>
      </div>
    </div>
  );
}

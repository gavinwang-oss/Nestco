"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";

function Unsubscribe() {
  const params = useSearchParams();
  const messages = params.get("type") === "messages";
  const kind = messages ? "message" : "match";
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");

  const stop = async () => {
    setState("saving");
    setError("");
    try {
      const res = await fetch(`/api/unsubscribe?${params}`, { method: "POST" });
      if (res.ok) return setState("done");
      setError((await res.json()).error);
    } catch {
      setError("Couldn't connect. Please try again.");
    }
    setState("idle");
  };

  return (
    <div className="max-w-sm mx-auto w-full px-4 py-16 text-center">
      <h1 className="text-xl font-bold text-gray-950 mb-2">
        {state === "done" ? `${messages ? "Message" : "Match"} emails are off` : `Stop ${kind} emails?`}
      </h1>
      <p className="text-sm text-gray-500 mb-6">
        {messages
          ? "We won't email you when someone messages you, so check your inbox on Nestco."
          : "This doesn't affect login links or emails about new messages."}{" "}
        You can turn them back on in your profile.
      </p>
      {state !== "done" && (
        <button onClick={stop} disabled={state === "saving"} className="px-5 py-3 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 cursor-pointer disabled:opacity-60">
          {state === "saving" ? "Saving..." : `Stop ${kind} emails`}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-red-500 mt-4">{error}</p>}
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />
      <Suspense><Unsubscribe /></Suspense>
    </div>
  );
}

"use client";

import { useState } from "react";
import Navbar from "@/components/Navbar";

export default function Unsubscribe() {
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");

  const stop = async () => {
    setState("saving");
    setError("");
    try {
      const res = await fetch(`/api/unsubscribe${window.location.search}`, { method: "POST" });
      if (res.ok) return setState("done");
      setError((await res.json()).error);
    } catch {
      setError("Couldn't connect. Please try again.");
    }
    setState("idle");
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />
      <div className="max-w-sm mx-auto w-full px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-gray-950 mb-2">{state === "done" ? "Match emails are off" : "Stop match emails?"}</h1>
        <p className="text-sm text-gray-500 mb-6">You&apos;ll still get login links and an email when someone messages you.</p>
        {state !== "done" && (
          <button onClick={stop} disabled={state === "saving"} className="px-5 py-3 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 cursor-pointer disabled:opacity-60">
            {state === "saving" ? "Saving..." : "Stop match emails"}
          </button>
        )}
        {error && <p role="alert" className="text-sm text-red-500 mt-4">{error}</p>}
      </div>
    </div>
  );
}

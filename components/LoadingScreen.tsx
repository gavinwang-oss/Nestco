"use client";

import { useEffect, useState } from "react";

const SLOW_AFTER_MS = 8000;

/** Shown while we work out who is logged in. Offers a reload if that takes too long. */
export default function LoadingScreen() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6" style={{ backgroundColor: "#F4F2EC" }}>
      <div role="status" className="flex flex-col items-center gap-3 text-center">
        <div className="w-7 h-7 bg-black rounded-md flex items-center justify-center" aria-hidden="true">
          <span className="text-white text-xs font-bold">N</span>
        </div>
        <p className="text-sm text-gray-500">
          {slow ? "This is taking longer than usual. Check your connection." : "Loading..."}
        </p>
        {slow && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 cursor-pointer"
          >
            Reload
          </button>
        )}
      </div>
    </div>
  );
}

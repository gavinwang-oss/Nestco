"use client";

import { useAuth } from "@/contexts/AuthContext";

export default function SuspendedScreen() {
  const { signOut } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center px-6 text-center" style={{ backgroundColor: "#F4F2EC" }}>
      <div className="max-w-sm">
        <h1 className="text-xl font-bold text-gray-950 mb-2">Your account is suspended</h1>
        <p className="text-sm text-gray-600 mb-6">
          You can&apos;t use Nestco right now, and your posts are hidden. If you think this is a mistake, email{" "}
          <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a>.
        </p>
        <button onClick={signOut} className="px-5 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 cursor-pointer">Sign out</button>
      </div>
    </div>
  );
}

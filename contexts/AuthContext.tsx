"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let settled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const settle = (next: User | null) => {
      settled = true;
      clearTimeout(retry);
      setUser(next);
      setLoading(false);
    };

    // Uses the login saved in this browser, so pages don't wait on the network unless it has
    // expired. This only decides what to show: the database and API routes check every request.
    const loadSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (settled) return;
        // Couldn't reach Supabase to renew an expired login. That isn't the same as logged out.
        if (!session && isAuthRetryableFetchError(error)) throw error;
        settle(session?.user ?? null);
      } catch {
        // Also reached when another auth call takes over the library's lock after 5 seconds
        if (!settled) retry = setTimeout(loadSession, 2000);
      }
    };
    loadSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // An empty first event can mean "logged out" or "couldn't check", so loadSession decides
      if (event === "INITIAL_SESSION" && !session) return;
      settle(session?.user ?? null);
    });

    return () => {
      settled = true;
      clearTimeout(retry);
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

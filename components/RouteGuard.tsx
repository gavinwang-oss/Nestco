"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { usePathname, useRouter } from "next/navigation";
import LoadingScreen from "@/components/LoadingScreen";
import SuspendedScreen from "@/components/SuspendedScreen";
import { useAuth } from "@/contexts/AuthContext";
import { loginPath } from "@/lib/nextPath";
import { supabase } from "@/lib/supabase";

// Anyone can visit these (no login required). "/" is the browse landing — logged-out
// visitors see filters and a count, and must log in to see any listing.
const PUBLIC_PATHS = ["/", "/login", "/dev-login", "/tos", "/privacy", "/about", "/unsubscribe", "/auth/callback"];

// Still readable while suspended
const INFO_PATHS = ["/tos", "/privacy", "/about", "/unsubscribe"];

// Internal-only routes — restricted to admin emails
const ADMIN_PATHS = ["/admin", "/workspace"];

// Everything else (/inbox, /requests, /saved, /create, /profile, /my-listings,
// /listings) requires any authenticated user.

async function fetchAccount(): Promise<{ admin: boolean; suspended: boolean }> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/me", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
  if (!res.ok) throw new Error("Couldn't check the account"); // SWR retries
  return res.json();
}

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const isAdminPath = ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const { data: account } = useSWR(user ? ["/api/me", user.id] : null, fetchAccount);
  const isAdmin = !!account?.admin;

  useEffect(() => {
    if (loading) return;
    if (isPublic) return;
    if (!user) {
      router.replace(loginPath(pathname + window.location.search));
      return;
    }
    // Authenticated but not admin → keep out of admin routes
    if (isAdminPath && account && !isAdmin) router.replace("/");
  }, [loading, user, pathname, isPublic, isAdminPath, account, isAdmin, router]);

  if (user && account?.suspended && !INFO_PATHS.includes(pathname)) return <SuspendedScreen />;

  // Public routes — always render immediately
  if (isPublic) return <>{children}</>;

  // Never show protected content until we know who this is
  if (loading) return <LoadingScreen />;

  // Not logged in — protected content stays hidden until redirect lands
  if (!user) return null;

  // Admin-only routes
  if (isAdminPath && !account) return <LoadingScreen />;
  if (isAdminPath) return isAdmin ? <>{children}</> : null;

  // Any authenticated user
  return <>{children}</>;
}

"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import LoadingScreen from "@/components/LoadingScreen";
import { useAuth } from "@/contexts/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { loginPath } from "@/lib/nextPath";

// Anyone can visit these (no login required). "/" is the browse landing — logged-out
// visitors see filters and a count, and must log in to see any listing.
const PUBLIC_PATHS = ["/", "/login", "/dev-login", "/tos", "/about", "/auth/callback"];

// Internal-only routes — restricted to admin emails
const ADMIN_PATHS = ["/admin", "/workspace"];

// Everything else (/inbox, /requests, /saved, /create, /profile, /my-listings,
// /listings) requires any authenticated user.

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const isAdminPath = ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const isAdmin = isAdminEmail(user?.email);

  useEffect(() => {
    if (loading) return;
    if (isPublic) return;
    if (!user) {
      router.replace(loginPath(pathname + window.location.search));
      return;
    }
    // Authenticated but not admin → keep out of admin routes
    if (isAdminPath && !isAdmin) router.replace("/");
  }, [loading, user, pathname, isPublic, isAdminPath, isAdmin, router]);

  // Public routes — always render immediately
  if (isPublic) return <>{children}</>;

  // Never show protected content until we know who this is
  if (loading) return <LoadingScreen />;

  // Not logged in — protected content stays hidden until redirect lands
  if (!user) return null;

  // Admin-only routes
  if (isAdminPath) return isAdmin ? <>{children}</> : null;

  // Any authenticated user
  return <>{children}</>;
}

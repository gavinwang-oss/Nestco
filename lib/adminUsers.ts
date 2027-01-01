export type AdminUser = {
  id: string;
  email: string | null;
  name: string | null;
  created_at: string;
  logged_in: boolean; // ever
  admin: boolean;
  listings: number;
  reports: number; // times reported by anyone
  suspension: { reason: string; created_at: string } | null;
};

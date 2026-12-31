// Shared by the report form, the report route and the admin page.
export const REPORT_REASONS = {
  scam: "Scam or fake listing",
  inaccurate: "Wrong or misleading information",
  harassment: "Harassment or threats",
  discrimination: "Discrimination",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
export type ReportKind = "listing" | "request" | "conversation";

export type AdminReport = {
  id: number;
  kind: ReportKind;
  target_id: number;
  reason: ReportReason;
  details: string;
  snapshot: string;
  status: "open" | "reviewed";
  created_at: string;
  reported: { id: string | null; name: string | null; email: string | null };
  reporter: { id: string | null; name: string | null; email: string | null };
  total_reports: number; // about this person, from anyone
};

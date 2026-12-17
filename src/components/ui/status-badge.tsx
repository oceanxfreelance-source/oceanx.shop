import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  blue: "bg-sky-100 text-sky-800",
  cyan: "bg-cyan-100 text-cyan-800",
  red: "bg-red-100 text-red-700",
  stone: "bg-stone-100 text-stone-700",
  violet: "bg-violet-100 text-violet-800",
};

const MAP: Record<string, [string, string]> = {
  // orders / payments
  pending_payment: ["Awaiting payment", "amber"], awaiting_payment: ["Awaiting payment", "amber"],
  payment_review: ["Payment under review", "blue"], receipt_submitted: ["Receipt submitted", "blue"], under_review: ["Under review", "blue"],
  paid: ["Paid", "green"], verified: ["Verified", "green"], rejected: ["Rejected", "red"], expired: ["Expired", "stone"],
  cancelled: ["Cancelled", "stone"], refunded: ["Refunded", "violet"],
  // products
  draft: ["Draft", "stone"], ai_processing: ["AI processing", "cyan"], awaiting_review: ["Awaiting review", "amber"],
  approved: ["Approved", "green"], published: ["Published", "green"], archived: ["Archived", "stone"],
  // tasks & approvals
  pending: ["Pending", "amber"], assigned: ["Assigned", "blue"], in_progress: ["In progress", "cyan"], awaiting_approval: ["Awaiting approval", "amber"],
  completed: ["Completed", "green"], failed: ["Failed", "red"], executed: ["Executed", "green"], changes_requested: ["Changes requested", "violet"],
  // factory
  queued: ["Queued", "stone"], planning: ["Planning", "cyan"], generating: ["Generating", "cyan"], quality_check: ["QA", "cyan"], revising: ["Revising", "violet"],
  // ideas
  // meetings
  summarizing: ["Writing minutes", "cyan"], concluded: ["Concluded", "green"],
  proposed: ["Proposed", "amber"], in_production: ["In production", "cyan"], built: ["Built", "green"],
  // support
  open: ["Open", "amber"], ai_answered: ["AI answered", "cyan"], awaiting_customer: ["Awaiting customer", "blue"], escalated: ["Escalated", "red"],
  resolved: ["Resolved", "green"], closed: ["Closed", "stone"],
  // downloads
  active: ["Active", "green"], revoked: ["Revoked", "red"], inactive: ["Not active", "stone"], limit_reached: ["Limit reached", "stone"],
  // email
  accepted: ["Accepted by provider", "blue"], delivered: ["Delivered", "green"], delayed: ["Delayed", "amber"], bounced: ["Bounced", "red"],
  complained: ["Complaint", "red"], not_configured: ["Not sent (email not configured)", "stone"],
  // campaigns
  subscribed: ["Subscribed", "green"], unsubscribed: ["Unsubscribed", "stone"], paused: ["Paused", "stone"],
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const [text, tone] = MAP[status] ?? [status.replace(/_/g, " "), "stone"];
  return <span className={cn("chip whitespace-nowrap", TONES[tone], className)}>{label ?? text}</span>;
}

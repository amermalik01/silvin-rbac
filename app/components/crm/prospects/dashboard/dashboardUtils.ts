// app/components/crm/prospects/dashboard/dashboardUtils.ts

import type {
  ProspectActivityType,
  ProspectPriority,
  ProspectStatus,
} from "@/lib/validations/prospect.schema";

/* Date ranges are shared by every dashboard: see lib/date-range.ts */
export {
  DATE_PRESETS,
  formatRangeLabel,
  rangeForPreset,
  toDateKey,
  type DateRange,
  type DateRangePreset,
} from "@/lib/date-range";

/** End of the user's local day, as an ISO instant (for "due today"). */
export function endOfTodayIso(): string {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

export function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

/* ============================================================
   DISPLAY
============================================================ */

export const FUNNEL_STATUSES: ProspectStatus[] = [
  "New",
  "Contacted",
  "Interested",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Lost",
];

export function statusLabel(status: ProspectStatus | string): string {
  return status === "Proposal" ? "Proposal Sent" : status;
}

/** Funnel / legend colours: greens getting lighter, Lost in red. */
export const STATUS_COLORS: Record<string, { bar: string; dot: string; text: string }> = {
  New: { bar: "bg-emerald-800", dot: "bg-emerald-800", text: "text-white" },
  Contacted: { bar: "bg-emerald-700", dot: "bg-emerald-700", text: "text-white" },
  Interested: { bar: "bg-emerald-600", dot: "bg-emerald-600", text: "text-white" },
  Qualified: { bar: "bg-emerald-500", dot: "bg-emerald-500", text: "text-white" },
  Proposal: { bar: "bg-emerald-400", dot: "bg-emerald-400", text: "text-white" },
  Negotiation: { bar: "bg-emerald-300", dot: "bg-emerald-300", text: "text-emerald-950" },
  Lost: { bar: "bg-rose-400", dot: "bg-rose-400", text: "text-white" },
};

export const STATUS_BADGE: Record<string, string> = {
  New: "bg-slate-100 text-slate-700",
  Contacted: "bg-emerald-50 text-emerald-700",
  Interested: "bg-emerald-100 text-emerald-800",
  Qualified: "bg-teal-50 text-teal-800",
  Proposal: "bg-emerald-100 text-emerald-800",
  Negotiation: "bg-emerald-100 text-emerald-800",
  Converted: "bg-green-100 text-green-800",
  Lost: "bg-rose-50 text-rose-700",
};

export const PRIORITY_BADGE: Record<ProspectPriority, string> = {
  High: "bg-rose-50 text-rose-700",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-emerald-50 text-emerald-700",
};

export const ACTIVITY_ICON: Record<ProspectActivityType, string> = {
  Call: "tabler:phone",
  Email: "tabler:mail",
  Meeting: "tabler:calendar-event",
  Task: "tabler:checkbox",
  Note: "tabler:notes",
  Other: "tabler:activity",
};

export function activityTitle(type: ProspectActivityType, company: string): string {
  switch (type) {
    case "Call":
      return `Call with ${company}`;
    case "Email":
      return `Email to ${company}`;
    case "Meeting":
      return `Meeting with ${company}`;
    case "Note":
      return `Note added for ${company}`;
    case "Task":
      return `Task for ${company}`;
    default:
      return `Activity for ${company}`;
  }
}

/** "10:24", "Yesterday, 16:15" or "28 Jan 2025, 09:47". */
export function formatRelativeDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const today = startOfToday();
  const yesterday = new Date(today.getTime() - 86_400_000);

  if (date >= today) return time;
  if (date >= yesterday) return `Yesterday, ${time}`;

  return `${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}, ${time}`;
}

export function initials(name?: string | null): string {
  if (!name?.trim()) return "—";
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** % change; null when there is no previous period to compare. */
export function percentChange(current: number, previous: number | null): number | null {
  if (previous === null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

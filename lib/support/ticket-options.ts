// lib/support/ticket-options.ts

/** Fixed choices for support tickets, shared by the form, the filters and the API checks. */

export const TICKET_TYPES = ["Warranty", "Service", "General"] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export const TICKET_PRIORITIES = ["High", "Medium", "Low"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

/** Matches support_tickets_status_check. Waiting Return and Repair come from the old ticket screen. */
export const TICKET_STATUSES = [
  "Open",
  "In Progress",
  "Awaiting Parts",
  "Waiting",
  "Waiting Return",
  "Repair",
  "Resolved",
  "Closed",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Statuses a new ticket can start in. */
export const NEW_TICKET_STATUSES = ["Open", "In Progress", "Awaiting Parts", "Waiting"] as const;

/** Counted as done on the dashboard (Resolved card and tab). */
export const DONE_STATUSES: readonly TicketStatus[] = ["Resolved", "Closed"];

export const TICKET_CATEGORIES = [
  "Technical Issue",
  "Error Code",
  "Battery & Charging",
  "Mechanical",
  "Parts Request",
  "Order & Delivery",
  "Billing",
  "Other",
] as const;

export const TICKET_DEPARTMENTS = ["After-Sales", "Customer Support", "Technical", "Warranty", "Sales", "Accounts"] as const;

export const TICKET_SOURCES = ["Email", "Phone", "WhatsApp", "Website", "Walk-in", "Dealer", "Manual"] as const;
export type TicketSource = (typeof TICKET_SOURCES)[number];

export const TICKET_TABS = ["all", "mine", "warranty", "service", "open", "resolved"] as const;
export type TicketTab = (typeof TICKET_TABS)[number];

export const TICKET_RANGES = ["7d", "30d", "90d", "year", "all"] as const;
export type TicketRange = (typeof TICKET_RANGES)[number];

export const TICKET_RANGE_LABELS: Record<TicketRange, string> = {
  "7d": "Last 7 Days",
  "30d": "Last 30 Days",
  "90d": "Last 90 Days",
  year: "This Year",
  all: "All Time",
};

export const TICKET_PAGE_SIZE = 10;

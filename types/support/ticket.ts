// types/support/ticket.ts

import type { TicketPriority, TicketStatus, TicketType } from "@/lib/support/ticket-options";

export interface SupportTicketRow {
  id: string;
  ticket_no: string;
  subject: string;
  customer_name: string;
  email: string | null;
  product_name: string | null;
  serial_no: string | null;
  ticket_type: TicketType;
  priority: TicketPriority;
  status: TicketStatus;
  source: string;
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  created_at: string;
}

export interface SupportTicketPage {
  rows: SupportTicketRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SupportTicketSummary {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
}

export interface SupportTicketUserOption {
  id: string;
  name: string;
  email: string;
}

export interface SupportTicketCustomerOption {
  id: string;
  name: string;
  code: string | null;
  email: string | null;
  phone: string | null;
}

/** A product (item) a ticket can be about. */
export interface SupportTicketProductOption {
  id: string;
  code: string;
  name: string;
}

/** A sales order a ticket can be about. */
export interface SupportTicketOrderOption {
  id: string;
  order_no: string;
  customer_name: string | null;
  order_date: string;
  status: string;
}

export interface SupportTicketOptions {
  users: SupportTicketUserOption[];
  myUserId: string;
}

export interface CreatedSupportTicket {
  id: string;
  ticket_no: string;
}

export interface SupportTicketActivity {
  id: string;
  previous_status: string | null;
  new_status: string;
  changed_by_name: string | null;
  changed_at: string;
  remarks: string | null;
}

/** One ticket with everything the view and edit screens show. */
export interface SupportTicketDetail {
  id: string;
  ticket_no: string;
  subject: string;
  customer_id: string | null;
  customer_name: string;
  email: string | null;
  phone: string | null;
  item_id: string | null;
  item_code: string | null;
  product_name: string | null;
  serial_no: string | null;
  sales_order_id: string | null;
  order_no: string | null;
  ticket_type: TicketType;
  category: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  department: string | null;
  source: string;
  description: string;
  next_action: string | null;
  due_date: string | null;
  open_date: string;
  close_date: string | null;
  created_at: string;
  created_by_name: string | null;
  updated_at: string;
  activity: SupportTicketActivity[];
}

/** What a quick change replaced, so it can be undone. */
export interface SupportTicketQuickChangeResult {
  ticket_no: string;
  previous: { status: TicketStatus; priority: TicketPriority };
  current: { status: TicketStatus; priority: TicketPriority };
}

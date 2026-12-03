// types/hr/attendance.ts

import type { LeaveColor, LeaveDuration, LeaveSettings } from "./leave";

/** present / half_day = came in; absent / leave / holiday = no clock times. */
export const ATTENDANCE_STATUSES = ["present", "half_day", "absent", "leave", "holiday"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_SOURCES = ["manual", "self"] as const;
export type AttendanceSource = (typeof ATTENDANCE_SOURCES)[number];

export interface AttendanceSettings {
  /** Arriving more than this many minutes after the start of the day counts as late. */
  late_after_minutes: number;
  /** IANA time zone used for "today" and for self check-in times. */
  time_zone: string;
  allow_self_check_in: boolean;
}

export interface AttendanceRecord {
  id: string;
  attendance_no: string;
  employee_id: string;
  employee_name: string;
  employee_code: string | null;
  department_name: string | null;
  attendance_date: string;
  status: AttendanceStatus;
  check_in: string | null;
  check_out: string | null;
  break_minutes: number;
  worked_minutes: number;
  late_minutes: number;
  early_leave_minutes: number;
  overtime_minutes: number;
  source: AttendanceSource;
  remarks: string | null;
  updated_by_name: string | null;
  updated_at: string;
  /** Change marker; send it back with undo / redo. */
  version: string;
}

export interface AttendanceVersion {
  id: string;
  version: string;
}

export interface AttendanceBulkResult {
  created: number;
  skipped: number;
  records: AttendanceVersion[];
}

/** Approved leave that touches a given day. */
export interface DayLeave {
  employee_id: string;
  date: string;
  leave_no: string;
  leave_type_name: string;
  color: LeaveColor;
  duration_type: LeaveDuration;
  start_time: string | null;
  end_time: string | null;
}

export interface AttendanceEmployee {
  id: string;
  name: string;
  employee_code: string | null;
  department_name: string | null;
}

export interface AttendanceDayRow extends AttendanceEmployee {
  record: AttendanceRecord | null;
  leave: DayLeave | null;
}

export interface AttendanceDay {
  date: string;
  is_working_day: boolean;
  rows: AttendanceDayRow[];
}

/** Compact record for the month sheet. */
export interface AttendanceCell {
  employee_id: string;
  date: string;
  status: AttendanceStatus;
  check_in: string | null;
  check_out: string | null;
  worked_minutes: number;
  late_minutes: number;
  overtime_minutes: number;
}

export interface AttendanceMonth {
  month: string;
  employees: AttendanceEmployee[];
  cells: AttendanceCell[];
  leaves: DayLeave[];
}

export interface MyAttendanceDay {
  employee_id: string;
  name: string;
  record: AttendanceRecord | null;
  leave: DayLeave | null;
}

export interface AttendanceOptions {
  today: string;
  now: string;
  settings: AttendanceSettings;
  workHours: LeaveSettings;
  myEmployeeId: string | null;
  me: MyAttendanceDay | null;
}

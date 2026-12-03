// app/components/hr/leaves/LeaveCalendarTab.tsx

"use client";

import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import useSWR from "swr";

import { describePartDay, isoWeekday, leaveWindow } from "@/lib/hr/leave-days";
import type { LeaveRequest, LeaveSettings } from "@/types/hr/leave";

import { Hint } from "@/components/ui/hint";
import { COLOR_STYLES, fetchData } from "./leaveUi";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PER_DAY = 3;

/** Short tag for part-day leave on a calendar chip: "½" or "2h". */
function partTag(r: LeaveRequest, settings: LeaveSettings): string {
  if (r.duration_type === "first_half" || r.duration_type === "second_half") return " ½";
  const window = r.duration_type === "hours" ? leaveWindow(r, settings) : null;
  return window ? ` ${Math.round(((window[1] - window[0]) / 60) * 10) / 10}h` : "";
}

export default function LeaveCalendarTab({
  refreshKey,
  settings,
}: {
  refreshKey: number;
  settings: LeaveSettings;
}) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const from = format(gridStart, "yyyy-MM-dd");
  const to = format(gridEnd, "yyyy-MM-dd");

  const { data, isLoading } = useSWR<LeaveRequest[]>(
    [`/api/hr/leaves?from=${from}&to=${to}`, refreshKey],
    ([url]: [string, number]) => fetchData<LeaveRequest[]>(url),
  );

  const days = useMemo(() => {
    const list: Date[] = [];
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) list.push(d);
    return list;
  }, [gridStart, gridEnd]);

  const active = (data ?? []).filter(
    (r) => r.status === "approved" || r.status === "pending",
  );

  const onDay = (day: Date) => {
    const key = format(day, "yyyy-MM-dd");
    const working = settings.working_days.includes(isoWeekday(key));
    return active.filter(
      (r) => r.start_date <= key && r.end_date >= key && (working || r.counted_off_days.includes(key)),
    );
  };

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="Previous month"
          >
            <Icon icon="tabler:chevron-left" />
          </button>
          <h3 className="min-w-[150px] text-center text-base font-bold text-slate-900 dark:text-slate-100">
            {format(month, "MMMM yyyy")}
          </h3>
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="Next month"
          >
            <Icon icon="tabler:chevron-right" />
          </button>
          <button
            type="button"
            onClick={() => setMonth(startOfMonth(new Date()))}
            className="ml-1 h-9 rounded-lg px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
          >
            Today
          </button>
          {isLoading && (
            <Icon
              icon="tabler:loader-2"
              className="ml-1 animate-spin text-slate-400"
            />
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded border border-emerald-300 bg-emerald-100" />{" "}
            Approved
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded border border-dashed border-amber-400 bg-white" />{" "}
            Waiting for approval
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((day) => {
            const people = onDay(day);
            const inMonth = isSameMonth(day, month);
            const weekend = !settings.working_days.includes(isoWeekday(format(day, "yyyy-MM-dd")));

            return (
              <div
                key={day.toISOString()}
                className={`min-h-[104px] border-b border-r border-slate-100 p-1.5 dark:border-slate-800 [&:nth-child(7n)]:border-r-0 ${
                  weekend
                    ? "bg-slate-50/80 dark:bg-slate-900/40"
                    : "bg-white dark:bg-transparent"
                } ${inMonth ? "" : "opacity-40"}`}
              >
                <div className="mb-1 flex justify-end">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday(day)
                        ? "bg-emerald-800 text-white"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {format(day, "d")}
                  </span>
                </div>

                {people.length > 0 && (
                  <div className="space-y-1">
                    {people.slice(0, MAX_PER_DAY).map((r) => (
                      <Hint
                        key={r.id}
                        label={[
                          r.employee_name,
                          r.leave_type_name,
                          describePartDay(r, settings),
                          r.status === "pending" ? "waiting for approval" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      >
                        <div
                          className={`truncate rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            r.status === "pending"
                              ? "border-dashed border-amber-400 bg-white text-slate-700 dark:bg-transparent dark:text-slate-300"
                              : COLOR_STYLES[r.leave_type_color].soft
                          }`}
                        >
                          {r.employee_name.split(" ")[0]}
                          {partTag(r, settings)}
                        </div>
                      </Hint>
                    ))}
                    {people.length > MAX_PER_DAY && (
                      <Hint
                        label={people
                          .slice(MAX_PER_DAY)
                          .map((r) => r.employee_name)
                          .join(", ")}
                      >
                        <div className="w-fit px-1 text-[11px] font-semibold text-slate-500">
                          +{people.length - MAX_PER_DAY} more
                        </div>
                      </Hint>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// app/components/hr/leaves/LeaveBalancesTab.tsx

"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";

import { formatLeaveDays } from "@/lib/hr/leave-days";
import type { EmployeeLeaveBalance } from "@/types/hr/leave";

import { COLOR_STYLES, initials, inputClass } from "./leaveUi";

type Props = {
  balances: EmployeeLeaveBalance[] | undefined;
  loading: boolean;
  year: number;
};

export default function LeaveBalancesTab({ balances, loading, year }: Props) {
  const [search, setSearch] = useState("");

  const list = (balances ?? []).filter((b) =>
    `${b.employee_name} ${b.employee_code} ${b.department_name ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          How much leave each person has used and has left in <strong>{year}</strong>. Annual leave uses the holiday
          entitlement on each employee&apos;s HR record.
        </p>
        {(balances?.length ?? 0) > 4 && (
          <div className="relative w-full sm:w-60">
            <Icon icon="tabler:search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a person…"
              className={`${inputClass} h-9 pl-9`}
            />
          </div>
        )}
      </div>

      {loading && !balances ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : !list.length ? (
        <p className="py-12 text-center text-sm text-slate-500">No employees to show.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {list.map((emp) => (
            <div
              key={emp.employee_id}
              className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  {initials(emp.employee_name)}
                </span>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{emp.employee_name}</div>
                  <div className="text-xs text-slate-500">
                    {emp.employee_code}
                    {emp.department_name ? ` · ${emp.department_name}` : ""}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {emp.balances.map((b) => {
                  const style = COLOR_STYLES[b.color];
                  const allowance = b.allowance ?? 0;
                  const takenPct = allowance ? Math.min(100, (b.taken / allowance) * 100) : 0;
                  const pendingPct = allowance ? Math.min(100 - takenPct, (b.pending / allowance) * 100) : 0;

                  return (
                    <div key={b.leave_type_id}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                          <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                          {b.leave_type_name}
                        </span>
                        {b.allowance === null ? (
                          <span className="text-xs text-slate-500">
                            {b.taken > 0 ? `${formatLeaveDays(b.taken)} taken` : "No limit"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">
                            <strong
                              className={`text-sm ${
                                (b.remaining ?? 0) <= 0 ? "text-rose-600" : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {formatLeaveDays(Math.max(b.remaining ?? 0, 0))}
                            </strong>{" "}
                            left of {allowance}
                          </span>
                        )}
                      </div>

                      {b.allowance !== null && (
                        <>
                          <div className="flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className={style.bar} style={{ width: `${takenPct}%` }} />
                            <div
                              className={`${style.bar} opacity-40`}
                              style={{ width: `${pendingPct}%` }}
                            />
                          </div>
                          {(b.taken > 0 || b.pending > 0) && (
                            <div className="mt-1 text-[11px] text-slate-500">
                              {b.taken > 0 && `${formatLeaveDays(b.taken)} taken`}
                              {b.taken > 0 && b.pending > 0 && " · "}
                              {b.pending > 0 && `${formatLeaveDays(b.pending)} waiting for approval`}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// app/components/crm/prospects/dashboard/ProspectDashboardControls.tsx

"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

import FilterPopover, {
  filterFieldClass,
  filterTriggerClass,
} from "@/app/components/shared/FilterPopover";
import {
  PROSPECT_PRIORITIES,
  PROSPECT_STATUSES,
} from "@/lib/validations/prospect.schema";
import type {
  ProspectPriority,
  ProspectSource,
  ProspectStatus,
} from "@/lib/validations/prospect.schema";
import { statusLabel } from "./dashboardUtils";

/* The date filter is shared by every dashboard. */
export { default as DateRangePicker } from "@/app/components/shared/DateRangeFilter";

/* ============================================================
   FILTER MENU
============================================================ */

export type ProspectQuickFilters = {
  status: ProspectStatus | null;
  priority: ProspectPriority | null;
  source: ProspectSource | null;
};

export function FilterMenu({
  value,
  onChange,
}: {
  value: ProspectQuickFilters;
  onChange: (filters: ProspectQuickFilters) => void;
}) {
  const [open, setOpen] = useState(false);

  /* Sources come from crm_sources (same list as the prospect form). */
  const [sources, setSources] = useState<string[]>([]);

  useEffect(() => {
    if (!open || sources.length) return;

    fetch("/api/setup/sales/sources", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : []))
      .then((rows: { name: string }[]) => {
        if (Array.isArray(rows)) setSources(rows.map((row) => row.name));
      })
      .catch(() => undefined);
  }, [open, sources.length]);

  const activeCount = [value.status, value.priority, value.source].filter(
    Boolean,
  ).length;

  const statuses = PROSPECT_STATUSES.filter((status) => status !== "Converted");

  return (
    <FilterPopover
      open={open}
      setOpen={setOpen}
      trigger={
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className={filterTriggerClass}
        >
          <Icon icon="tabler:filter" className="text-lg text-slate-600" />
          Filter
          {activeCount > 0 && (
            <span className="rounded-full bg-emerald-700 px-1.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
      }
    >
      <div className="w-64 space-y-3">
        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Status
          <select
            value={value.status ?? ""}
            onChange={(event) =>
              onChange({
                ...value,
                status: (event.target.value || null) as ProspectStatus | null,
              })
            }
            className={filterFieldClass}
          >
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Priority
          <select
            value={value.priority ?? ""}
            onChange={(event) =>
              onChange({
                ...value,
                priority: (event.target.value || null) as ProspectPriority | null,
              })
            }
            className={filterFieldClass}
          >
            <option value="">All priorities</option>
            {PROSPECT_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Source
          <select
            value={value.source ?? ""}
            onChange={(event) =>
              onChange({
                ...value,
                source: (event.target.value || null) as ProspectSource | null,
              })
            }
            className={filterFieldClass}
          >
            <option value="">All sources</option>
            {sources.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() => onChange({ status: null, priority: null, source: null })}
            className="text-xs font-semibold text-slate-600 hover:underline disabled:opacity-40"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md bg-emerald-800 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-900"
          >
            Done
          </button>
        </div>
      </div>
    </FilterPopover>
  );
}

// app/components/hr/employees/EmployeeList.tsx
//
// Employees page: four stat cards that filter the table below, a filter bar, the paged
// employee table and the latest joiners. Everything is limited to the user's HR scope.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import useSWR from "swr";
import { format, parseISO } from "date-fns";

import Breadcrumbs from "@/app/components/layout/shared/breadcrumb/BreadcrumbComp";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/lib/hooks/usePermissions";
import type {
  EmployeeDirectoryPage,
  EmployeeDirectoryQuery,
  EmployeeDirectoryRow,
  EmployeeDirectorySummary,
  EmployeeSortKey,
  EmployeeStatusFilter,
} from "@/types/hr/employee-directory";

import { cardClass, fetchData, initials, personStyle, primaryButtonClass } from "../leaves/leaveUi";

type Props = { slug: string };

type Filters = Pick<EmployeeDirectoryQuery, "departmentId" | "status" | "city" | "jobStatus">;

const EMPTY_FILTERS: Filters = { departmentId: "", status: "", city: "", jobStatus: "" };
const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: EmployeeStatusFilter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "on_leave", label: "On leave today" },
  { value: "inactive", label: "Inactive" },
  { value: "terminated", label: "Terminated" },
];

const STATUS_CHIP = {
  active: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  on_leave: {
    label: "On Leave",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  inactive: {
    label: "Inactive",
    className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    dot: "bg-slate-400",
  },
  terminated: {
    label: "Terminated",
    className: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    dot: "bg-rose-500",
  },
} as const;

function jobStatusLabel(value: string | null): string {
  if (!value) return "—";
  if (value === "full_time") return "Full-time";
  if (value === "part_time") return "Part-time";
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDate(value: string | null): string {
  return value ? format(parseISO(value), "dd MMM yyyy") : "—";
}

/** Page numbers to show, with null for a gap: 1 … 4 5 6 … 12 */
function pageList(current: number, last: number): (number | null)[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                         */
/* ------------------------------------------------------------------ */

function Avatar({ id, name, size = "h-9 w-9 text-xs" }: { id: string; name: string; size?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border font-bold ${size} ${personStyle(id).soft}`}
    >
      {initials(name)}
    </span>
  );
}

function FilterSelect({
  icon,
  value,
  onChange,
  placeholder,
  options,
  id,
}: {
  icon: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
  id?: string;
}) {
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{placeholder}</span>
      <Icon
        icon={icon}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-emerald-700 dark:text-emerald-400"
      />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 w-full cursor-pointer appearance-none rounded-lg border bg-white pl-10 pr-9 text-sm outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 dark:bg-slate-950 ${
          value
            ? "border-emerald-500 font-semibold text-emerald-900 dark:border-emerald-700 dark:text-emerald-200"
            : "border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200"
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon
        icon="tabler:chevron-down"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
      />
    </label>
  );
}

function SortHeader({
  label,
  sortKey,
  sort,
  dir,
  onSort,
}: {
  label: string;
  sortKey: EmployeeSortKey;
  sort: EmployeeSortKey;
  dir: "asc" | "desc";
  onSort: (key: EmployeeSortKey) => void;
}) {
  const active = sort === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-1 font-semibold hover:text-emerald-800 dark:hover:text-emerald-300 ${
        active ? "text-emerald-800 dark:text-emerald-300" : ""
      }`}
    >
      {label}
      <Icon
        icon={active ? (dir === "asc" ? "tabler:sort-ascending" : "tabler:sort-descending") : "tabler:arrows-sort"}
        className={active ? "text-sm" : "text-sm text-slate-400"}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export default function EmployeeList({ slug }: Props) {
  const router = useRouter();
  const { can } = usePermissions();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<EmployeeSortKey>("code");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  // Search waits until typing pauses.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: summary } = useSWR<EmployeeDirectorySummary, Error>(
    "/api/hr/employees/directory/summary",
    fetchData<EmployeeDirectorySummary>,
  );

  const params = new URLSearchParams({
    search,
    ...filters,
    sort,
    dir,
    page: String(page),
    pageSize: String(PAGE_SIZE),
  });
  const {
    data: list,
    error,
    isLoading,
  } = useSWR<EmployeeDirectoryPage, Error>(
    `/api/hr/employees/directory?${params.toString()}`,
    fetchData<EmployeeDirectoryPage>,
    { keepPreviousData: true },
  );

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const onSort = (key: EmployeeSortKey) => {
    if (sort === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(key);
      setDir("asc");
    }
    setPage(1);
  };

  const hasFilters = Boolean(search || filters.departmentId || filters.status || filters.city || filters.jobStatus);
  const stats = summary?.stats;
  const opts = summary?.options;

  const statCards: {
    key: string;
    label: string;
    value: number | undefined;
    icon: string;
    active: boolean;
    onClick: () => void;
    hint: string;
    extra?: React.ReactNode;
  }[] = [
    {
      key: "total",
      label: "Total Employees",
      value: stats?.total,
      icon: "tabler:users-group",
      active: !filters.status,
      onClick: () => setFilter("status", ""),
      hint: "Show everyone",
      extra:
        stats?.growthPct !== null && stats?.growthPct !== undefined && stats.growthPct !== 0 ? (
          <span
            className={`flex items-center gap-0.5 text-xs font-semibold ${
              stats.growthPct > 0 ? "text-emerald-700" : "text-rose-600"
            }`}
            title="Change since 1 January"
          >
            <Icon icon={stats.growthPct > 0 ? "tabler:arrow-up" : "tabler:arrow-down"} />
            {stats.growthPct > 0 ? "+" : ""}
            {stats.growthPct}%
          </span>
        ) : null,
    },
    {
      key: "active",
      label: "Active",
      value: stats?.active,
      icon: "tabler:user-check",
      active: filters.status === "active",
      onClick: () => setFilter("status", "active"),
      hint: "Show active employees",
    },
    {
      key: "leave",
      label: "On Leave",
      value: stats?.onLeaveToday,
      icon: "tabler:calendar-user",
      active: filters.status === "on_leave",
      onClick: () => setFilter("status", "on_leave"),
      hint: "Show who is on leave today",
    },
    {
      key: "departments",
      label: "Departments",
      value: stats?.departments,
      icon: "tabler:stack-2",
      active: Boolean(filters.departmentId),
      onClick: () => {
        const select = document.getElementById("employee-department-filter") as HTMLSelectElement | null;
        select?.focus();
        select?.showPicker?.();
      },
      hint: "Filter by department",
    },
  ];

  const total = list?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const rowStatus = (row: EmployeeDirectoryRow) =>
    row.on_leave_today ? STATUS_CHIP.on_leave : (STATUS_CHIP[row.status] ?? STATUS_CHIP.inactive);

  return (
    <div className="space-y-4">
      <Breadcrumbs items={[{ label: "HR" }, { label: "Employees" }]} />

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Icon icon="tabler:id-badge-2" className="text-[26px]" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Employees</h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Manage employee records, departments and employment details.
            </p>
          </div>
        </div>
        {can("employees.create") && (
          <Link href={`/${slug}/hr/employees/new`} className={primaryButtonClass}>
            <Icon icon="tabler:user-plus" className="text-lg" />
            Add Employee
          </Link>
        )}
      </div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((s) => (
          <button
            key={s.key}
            type="button"
            title={s.hint}
            aria-pressed={s.active}
            onClick={s.onClick}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left shadow-sm transition hover:border-emerald-400 hover:shadow-md sm:p-4 ${
              s.active && s.key !== "departments"
                ? "border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30"
                : "border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#11161D]"
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 sm:h-12 sm:w-12 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Icon icon={s.icon} className="text-[22px] sm:text-[26px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-tight text-slate-700 dark:text-slate-300">
                {s.label}
              </span>
              <span className="flex items-baseline gap-3">
                <span className="text-2xl font-bold leading-tight tabular-nums text-slate-900 sm:text-3xl dark:text-slate-100">
                  {s.value === undefined ? (
                    <span className="inline-block h-7 w-10 animate-pulse rounded bg-slate-100 align-middle dark:bg-slate-800" />
                  ) : (
                    s.value
                  )}
                </span>
                {s.extra}
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* FILTERS */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(220px,1.6fr)_repeat(4,minmax(0,1fr))_auto] lg:items-center">
        <label className="relative col-span-2 block lg:col-span-1">
          <span className="sr-only">Search employees</span>
          <Icon
            icon="tabler:search"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-slate-400"
          />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, ID, job title…"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>
        <FilterSelect
          icon="tabler:briefcase"
          placeholder="Department"
          value={filters.departmentId}
          onChange={(v) => setFilter("departmentId", v)}
          options={(opts?.departments ?? []).map((d) => ({ value: d.id, label: d.name }))}
          id="employee-department-filter"
        />
        <FilterSelect
          icon="tabler:activity-heartbeat"
          placeholder="Status"
          value={filters.status}
          onChange={(v) => setFilter("status", v as Filters["status"])}
          options={STATUS_OPTIONS}
        />
        <FilterSelect
          icon="tabler:map-pin"
          placeholder="Location"
          value={filters.city}
          onChange={(v) => setFilter("city", v)}
          options={(opts?.cities ?? []).map((c) => ({ value: c, label: c }))}
        />
        <FilterSelect
          icon="tabler:stack-2"
          placeholder="Employment Type"
          value={filters.jobStatus}
          onChange={(v) => setFilter("jobStatus", v)}
          options={(opts?.jobStatuses ?? []).map((j) => ({ value: j, label: jobStatusLabel(j) }))}
        />
        <button
          type="button"
          onClick={resetFilters}
          disabled={!hasFilters}
          className="h-10 justify-self-start px-2 text-sm font-semibold text-emerald-700 underline-offset-4 hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline lg:justify-self-end dark:text-emerald-400"
        >
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* TABLE */}
        <section className={`${cardClass} min-w-0 overflow-hidden xl:col-span-9`}>
          {error ? (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-rose-700 dark:text-rose-300">
              <Icon icon="tabler:alert-triangle" className="text-lg" />
              {error.message}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr className="[&>th]:whitespace-nowrap [&>th]:px-2.5 [&>th]:py-3 [&>th]:font-semibold">
                    <th className="pl-4">
                      <SortHeader label="Employee ID" sortKey="code" sort={sort} dir={dir} onSort={onSort} />
                    </th>
                    <th>
                      <SortHeader label="Employee Name" sortKey="name" sort={sort} dir={dir} onSort={onSort} />
                    </th>
                    <th>Job Title</th>
                    <th>Department</th>
                    <th>Location</th>
                    <th>Manager</th>
                    <th>Employment Type</th>
                    <th>
                      <SortHeader label="Start Date" sortKey="start_date" sort={sort} dir={dir} onSort={onSort} />
                    </th>
                    <th>Status</th>
                    <th className="pr-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-slate-100 dark:divide-slate-800 ${isLoading && list ? "opacity-60" : ""}`}
                >
                  {!list &&
                    Array.from({ length: 6 }, (_, i) => (
                      <tr key={i}>
                        <td colSpan={10} className="px-4 py-3">
                          <div className="h-6 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                        </td>
                      </tr>
                    ))}

                  {list && list.rows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-500">
                        <Icon icon="tabler:user-search" className="mx-auto mb-2 text-3xl text-emerald-600" />
                        {hasFilters ? "No employees match these filters." : "No employees yet."}
                      </td>
                    </tr>
                  )}

                  {list?.rows.map((row) => {
                    const chip = rowStatus(row);
                    return (
                      <tr
                        key={row.id}
                        onClick={() => router.push(`/${slug}/hr/employees/${row.id}`)}
                        className="cursor-pointer text-slate-700 transition-colors hover:bg-emerald-50/50 dark:text-slate-200 dark:hover:bg-emerald-950/20 [&>td]:px-2.5 [&>td]:py-2.5"
                      >
                        <td className="whitespace-nowrap pl-4 font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {row.employee_code ?? "—"}
                        </td>
                        <td>
                          <span className="flex items-center gap-2.5">
                            <Avatar id={row.id} name={row.name} />
                            <span className="whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                              {row.name}
                            </span>
                          </span>
                        </td>
                        <td className="max-w-[160px] truncate" title={row.job_title ?? undefined}>
                          {row.job_title ?? "—"}
                        </td>
                        <td className="whitespace-nowrap">
                          {row.department_name ? (
                            <span className="flex items-center gap-1.5">
                              <Icon
                                icon="tabler:briefcase"
                                className="text-base text-emerald-700 dark:text-emerald-400"
                              />
                              {row.department_name}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap">
                          {row.city ? (
                            <span className="flex items-center gap-1.5">
                              <Icon
                                icon="tabler:map-pin"
                                className="text-base text-emerald-700 dark:text-emerald-400"
                              />
                              {row.city}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap">{row.manager_name ?? "—"}</td>
                        <td>
                          {row.job_status ? (
                            <span className="whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800">
                              {jobStatusLabel(row.job_status)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="whitespace-nowrap tabular-nums">{formatDate(row.start_date)}</td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${chip.dot}`} />
                            {chip.label}
                          </span>
                        </td>
                        <td className="pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={`Actions for ${row.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <Icon icon="tabler:dots" className="text-lg" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link href={`/${slug}/hr/employees/${row.id}`} className="flex items-center gap-2">
                                  <Icon icon="tabler:eye" /> View
                                </Link>
                              </DropdownMenuItem>
                              {can("employees.edit") && (
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/${slug}/hr/employees/${row.id}/edit`}
                                    className="flex items-center gap-2"
                                  >
                                    <Icon icon="tabler:edit" /> Edit
                                  </Link>
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* PAGINATION */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm sm:flex-row dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              Showing {from}–{to} of {total} {total === 1 ? "employee" : "employees"}
            </span>
            {lastPage > 1 && (
              <nav className="flex items-center gap-1.5" aria-label="Pages">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  aria-label="Previous page"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Icon icon="tabler:chevron-left" />
                </button>
                {pageList(page, lastPage).map((p, i) =>
                  p === null ? (
                    <span key={`gap-${i}`} className="px-1 text-slate-400">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      aria-current={p === page ? "page" : undefined}
                      className={`h-9 min-w-9 rounded-lg border px-2 text-sm font-semibold tabular-nums ${
                        p === page
                          ? "border-emerald-800 bg-emerald-800 text-white dark:border-emerald-600 dark:bg-emerald-600"
                          : "border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  disabled={page === lastPage}
                  aria-label="Next page"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Icon icon="tabler:chevron-right" />
                </button>
              </nav>
            )}
          </div>
        </section>

        {/* NEW JOINERS */}
        <section className={`${cardClass} p-4 xl:col-span-3`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Icon icon="tabler:user-plus" className="text-xl text-emerald-700 dark:text-emerald-400" />
              New Joiners
            </h3>
            <button
              type="button"
              onClick={() => {
                setSort("start_date");
                setDir("desc");
                setPage(1);
              }}
              className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              View all
            </button>
          </div>
          {!summary ? (
            <div className="h-40 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ) : summary.newJoiners.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Nobody has joined in the last 3 months.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.newJoiners.map((j) => (
                <li key={j.id}>
                  <Link
                    href={`/${slug}/hr/employees/${j.id}`}
                    className="flex items-center gap-3 py-2.5 hover:opacity-80"
                  >
                    <Avatar id={j.id} name={j.name} size="h-10 w-10 text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {j.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500">{j.job_title ?? "No job title"}</span>
                    </span>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                      {format(parseISO(j.start_date), "dd MMM yyyy")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

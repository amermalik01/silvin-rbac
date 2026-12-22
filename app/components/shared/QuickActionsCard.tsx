// app/components/shared/QuickActionsCard.tsx
//
// "Quick Actions" card used on every dashboard (company, HR, parties, items, ...):
// a mint header with the bolt chip, then one bordered button per action.

"use client";

import Link from "next/link";
import { Icon } from "@iconify/react";

export type QuickAction = {
  label: string;
  icon: string;
  href: string;
  /** Optional one-line hint under the label. */
  description?: string;
  /** Optional count, e.g. requests waiting. Hidden when 0. */
  badge?: number;
};

type Props = {
  actions: QuickAction[];
  title?: string;
  subtitle?: string;
  /** Shown when the user's roles leave no actions. */
  emptyText?: string;
  className?: string;
};

export default function QuickActionsCard({
  actions,
  title = "Quick Actions",
  subtitle = "Shortcuts to common tasks",
  emptyText = "No quick actions for your roles.",
  className = "",
}: Props) {
  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-emerald-950/40 bg-white shadow-md dark:border-emerald-900/60 dark:bg-[#11161D] ${className}`}
    >
      <div className="mb-4 flex items-center gap-3 border-b border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-5 text-black dark:border-emerald-900/60 dark:from-emerald-950/40 dark:to-[#11161D] dark:text-white">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-300 text-emerald-950 shadow-[0_0_16px_rgba(110,231,183,0.45)]">
          <Icon icon="tabler:bolt" className="h-5.5 w-5.5" />
        </span>
        <div className="leading-tight">
          <h3 className="text-base font-bold tracking-tight text-emerald-900 dark:text-emerald-200">{title}</h3>
          <p className="text-[11px] dark:text-emerald-100/70">{subtitle}</p>
        </div>
      </div>

      <div className="space-y-2.5 p-5">
        {actions.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>}

        {actions.map((action, index) => (
          <Link
            key={action.label}
            href={action.href}
            className="group flex items-center gap-3 rounded-xl border border-emerald-950/40 px-3 py-2.5 text-sm font-semibold text-emerald-900 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md dark:border-emerald-900/60 dark:text-emerald-100"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Icon icon={action.icon} className="h-4.5 w-4.5" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate">{action.label}</span>
              {action.description && (
                <span className="block truncate text-[11px] font-normal text-emerald-700/80 dark:text-emerald-300/70">
                  {action.description}
                </span>
              )}
            </span>

            {(action.badge ?? 0) > 0 && (
              <span className="shrink-0 rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">
                {action.badge}
              </span>
            )}

            <Icon
              icon="tabler:arrow-right"
              className={`h-4 w-4 shrink-0 transition group-hover:translate-x-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 ${
                index === 0 ? "text-emerald-700 dark:text-emerald-400" : "text-emerald-200 dark:text-emerald-800"
              }`}
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

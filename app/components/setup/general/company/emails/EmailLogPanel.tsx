// app/components/setup/general/company/emails/EmailLogPanel.tsx
// Every email the company sent: when, what, to whom, and whether it went.

"use client";

import { Icon } from "@iconify/react";
import { format, parseISO } from "date-fns";

import type { EmailLogEntry, EmailTemplateKey } from "@/types/email";

export default function EmailLogPanel({
  rows,
  error,
  labels,
}: {
  rows: EmailLogEntry[] | undefined;
  error: string | null;
  labels: Record<EmailTemplateKey, { label: string; icon: string }>;
}) {
  if (error) return <p className="py-10 text-center text-sm text-rose-600">{error}</p>;
  if (!rows)
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
    );
  if (!rows.length)
    return (
      <div className="flex flex-col items-center gap-2 py-14 text-center">
        <Icon icon="tabler:mail" className="text-4xl text-emerald-600" />
        <p className="text-sm text-slate-500">Nothing sent yet. Emails you send, and tests, show up here.</p>
      </div>
    );

  return (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
      {rows.map((r) => {
        const l = labels[r.template_key];
        return (
          <li key={r.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50">
              <Icon icon={l?.icon ?? "tabler:mail"} className="text-lg" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{r.subject}</div>
              <div className="truncate text-xs text-slate-500">
                {l?.label ?? r.template_key}
                {r.record_no ? ` ${r.record_no}` : ""} · to {r.recipients.join(", ")}
                {r.cc.length ? ` · cc ${r.cc.join(", ")}` : ""}
              </div>
              {r.attachments.length > 0 && (
                <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-slate-500">
                  <Icon icon="tabler:paperclip" className="shrink-0" />
                  <span className="truncate">{r.attachments.join(", ")}</span>
                </div>
              )}
              {r.status === "failed" && r.error && <div className="mt-0.5 text-xs text-rose-600">{r.error}</div>}
            </div>
            <div className="flex shrink-0 items-center gap-2 text-right">
              {r.is_test && (
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300">Test</span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  r.status === "sent"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                }`}
              >
                <Icon icon={r.status === "sent" ? "tabler:check" : "tabler:x"} />
                {r.status === "sent" ? "Sent" : "Failed"}
              </span>
              <span className="w-28 text-[11px] text-slate-500">
                {format(parseISO(r.created_at), "d MMM, HH:mm")}
                {r.sent_by_name ? <span className="block truncate">{r.sent_by_name}</span> : null}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

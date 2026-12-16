// app/components/support/tickets/TicketView.tsx

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { format, parseISO } from "date-fns";
import useSWR from "swr";

import Breadcrumbs from "@/app/components/layout/shared/breadcrumb/BreadcrumbComp";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UndoRedoButtons } from "@/components/ui/undo-redo";
import { usePermissions } from "@/lib/hooks/usePermissions";
import { TICKET_PRIORITIES, TICKET_STATUSES, type TicketPriority, type TicketStatus } from "@/lib/support/ticket-options";
import type { SupportTicketDetail } from "@/types/support/ticket";

import {
  PRIORITY_BADGE,
  PRIORITY_DOT,
  STATUS_BADGE,
  STATUS_DOT,
  TYPE_BADGE,
  cardClass,
  fetchData,
  formatTicketDate,
  primaryButtonClass,
  secondaryButtonClass,
} from "./ticketUi";
import { useTicketQuickChange } from "./useTicketQuickChange";

function Card({ title, icon, children, className = "" }: { title: string; icon: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${cardClass} p-5 ${className}`}>
      <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
        <Icon icon={icon} className="text-xl text-slate-600 dark:text-slate-400" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] items-center gap-3 py-1.5 text-sm">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="min-w-0 font-medium text-slate-800 dark:text-slate-100">{children}</dd>
    </div>
  );
}

const empty = <span className="font-normal text-slate-400">—</span>;

const dateText = (iso: string | null) => (iso ? format(parseISO(iso), "dd/MM/yyyy") : null);

const radioClass = "gap-2 py-2 pr-3 text-sm text-slate-700 focus:bg-emerald-50 focus:text-emerald-900 dark:text-slate-200";

/** A badge that opens a list to pick from, as the status button in the design. */
function Picker<T extends string>({
  value,
  options,
  badge,
  dot,
  label,
  disabled,
  onPick,
}: {
  value: T;
  options: readonly T[];
  badge: string;
  dot: Record<T, string>;
  label: string;
  disabled: boolean;
  onPick: (value: T) => void;
}) {
  if (disabled) return <span className={`${badge} px-3 py-1.5 text-sm`}>{value}</span>;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} className={`${badge} gap-1.5 px-3 py-1.5 text-sm hover:opacity-90`}>
          {value}
          <Icon icon="tabler:chevron-down" className="text-base" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 border border-slate-200 dark:border-slate-700">
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onPick(v as T)}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o} value={o} className={radioClass}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${dot[o]}`} />
              {o}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function TicketView({ slug, id }: { slug: string; id: string }) {
  const { can } = usePermissions();
  const quick = useTicketQuickChange();
  const canEdit = can("support_ticket.edit");

  const { data: t, error } = useSWR<SupportTicketDetail, Error>(
    `/api/support/tickets/${id}`,
    fetchData<SupportTicketDetail>,
  );

  const listHref = `/${slug}/support/tickets`;

  if (error) {
    return (
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: "Support" }, { label: "Tickets", href: listHref }, { label: "Ticket" }]} />
        <div className={`${cardClass} p-10 text-center`}>
          <Icon icon="solar:ticket-linear" className="mx-auto text-4xl text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{error.message}</p>
          <Link href={listHref} className={`${secondaryButtonClass} mt-4`}>
            <Icon icon="tabler:arrow-left" className="text-base" />
            Back to tickets
          </Link>
        </div>
      </div>
    );
  }

  if (!t) {
    return (
      <div className="space-y-4">
        <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        <div className="h-28 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="h-64 animate-pulse rounded-xl bg-slate-100 xl:col-span-7 dark:bg-slate-800" />
          <div className="h-64 animate-pulse rounded-xl bg-slate-100 xl:col-span-5 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const overdue =
    t.due_date && !["Resolved", "Closed"].includes(t.status) && t.due_date < format(new Date(), "yyyy-MM-dd");

  return (
    <div className="space-y-4">
      <Breadcrumbs items={[{ label: "Support" }, { label: "Tickets", href: listHref }, { label: t.ticket_no }]} />

      {/* HEADER */}
      <section className={`${cardClass} flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Icon icon="tabler:bike" className="text-4xl" />
          </span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-lg font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                #{t.ticket_no}
              </span>
              <span className="min-w-0 break-words">{t.subject}</span>
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Icon icon="tabler:user" className="text-lg text-slate-500" />
                {t.customer_name}
              </span>
              {(t.serial_no || t.product_name) && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon icon="tabler:bike" className="text-lg text-slate-500" />
                  {t.serial_no ?? t.product_name}
                  {t.serial_no && t.product_name && ` (${t.product_name})`}
                </span>
              )}
              {t.email && (
                <a href={`mailto:${t.email}`} className="inline-flex items-center gap-1.5 hover:text-emerald-700">
                  <Icon icon="tabler:mail" className="text-lg text-slate-500" />
                  {t.email}
                </a>
              )}
              {t.phone && (
                <a href={`tel:${t.phone}`} className="inline-flex items-center gap-1.5 hover:text-emerald-700">
                  <Icon icon="tabler:phone" className="text-lg text-slate-500" />
                  {t.phone}
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && <UndoRedoButtons history={quick.history} />}
          <Picker<TicketPriority>
            value={t.priority}
            options={TICKET_PRIORITIES}
            badge={PRIORITY_BADGE[t.priority]}
            dot={PRIORITY_DOT}
            label="Change priority"
            disabled={!canEdit}
            onPick={(priority) => void quick.change(t, { priority })}
          />
          <Picker<TicketStatus>
            value={t.status}
            options={TICKET_STATUSES}
            badge={STATUS_BADGE[t.status]}
            dot={STATUS_DOT}
            label="Change status"
            disabled={!canEdit}
            onPick={(status) => void quick.change(t, { status })}
          />
        </div>
      </section>

      {/* DETAILS */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card title="Ticket Information" icon="solar:document-text-linear" className="xl:col-span-7">
          <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row label="Type">
              <span className={TYPE_BADGE[t.ticket_type]}>{t.ticket_type}</span>
            </Row>
            <Row label="Category">{t.category ?? empty}</Row>
            <Row label="Priority">
              <span className={PRIORITY_BADGE[t.priority]}>{t.priority}</span>
            </Row>
            <Row label="Status">
              <span className={STATUS_BADGE[t.status]}>{t.status}</span>
            </Row>
            <Row label="Assigned To">
              {t.assigned_to_name ? (
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">
                    {t.assigned_to_name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase())
                      .join("")}
                  </span>
                  {t.assigned_to_name}
                </span>
              ) : (
                empty
              )}
            </Row>
            <Row label="Department">{t.department ?? empty}</Row>
            <Row label="Source">{t.source}</Row>
            <Row label="Created">
              {formatTicketDate(t.created_at)}
              {t.created_by_name && <span className="font-normal text-slate-500"> · {t.created_by_name}</span>}
            </Row>
          </dl>
        </Card>

        <Card title="Product & Order" icon="solar:box-linear" className="xl:col-span-5">
          <dl>
            <Row label="Model">{t.product_name ?? empty}</Row>
            <Row label="Serial No.">{t.serial_no ?? empty}</Row>
            <Row label="Order No.">{t.order_no ?? empty}</Row>
            <Row label="Opened">{dateText(t.open_date)}</Row>
            <Row label="Closed">{dateText(t.close_date) ?? empty}</Row>
          </dl>
        </Card>

        <Card title="Description" icon="solar:notes-linear" className="xl:col-span-7">
          {t.description ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t.description}</p>
          ) : (
            <p className="text-sm text-slate-400">No description.</p>
          )}
        </Card>

        <Card title="Next Action" icon="solar:flag-linear" className="xl:col-span-5">
          <dl>
            <Row label="Next Action">{t.next_action ?? empty}</Row>
            <Row label="Due Date">
              {t.due_date ? (
                <span className={overdue ? "text-rose-600" : undefined}>
                  {dateText(t.due_date)}
                  {overdue && <span className="ml-1.5 text-xs font-semibold">Overdue</span>}
                </span>
              ) : (
                empty
              )}
            </Row>
          </dl>
        </Card>

        <Card title="Recent Activity" icon="solar:history-linear" className="xl:col-span-12">
          {t.activity.length === 0 ? (
            <p className="text-sm text-slate-400">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {t.activity.map((a, i) => (
                <li key={a.id} className="grid grid-cols-[16px_160px_1fr_auto] items-center gap-3 py-2.5 text-sm">
                  <span className={`h-2.5 w-2.5 rounded-full ${i === 0 ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-600"}`} />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{a.remarks ?? "Status changed"}</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {a.previous_status ? (
                      <>
                        Status changed from “{a.previous_status}” to “{a.new_status}”.
                      </>
                    ) : (
                      <>Opened as “{a.new_status}”.</>
                    )}
                  </span>
                  <span className="whitespace-nowrap text-xs text-slate-500">
                    {a.changed_by_name ?? "System"} · {formatTicketDate(a.changed_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ACTIONS */}
      <div className={`${cardClass} flex items-center justify-between gap-3 p-4`}>
        <Link href={listHref} className={secondaryButtonClass}>
          <Icon icon="tabler:arrow-left" className="text-base" />
          Back
        </Link>
        {canEdit && (
          <Link href={`${listHref}/${t.id}/edit`} className={primaryButtonClass}>
            <Icon icon="solar:pen-linear" className="text-base" />
            Edit Ticket
          </Link>
        )}
      </div>
    </div>
  );
}

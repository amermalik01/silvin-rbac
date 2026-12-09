// app/components/setup/general/company/emails/EmailFieldPicker.tsx
// "Add new" fill-in: pick any column of the document, its customer or supplier, or your company.
// The picked field is added where the cursor was, and its chip then shows in every template it fits.

"use client";

import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";

import { inputClass } from "@/app/components/hr/leaves/leaveUi";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { EmailFieldGroup } from "@/types/email";

const GROUP_ICON: Record<EmailFieldGroup["group"], string> = {
  doc: "tabler:file-text",
  party: "tabler:building-store",
  company: "tabler:building",
};

export default function EmailFieldPicker({
  groups,
  templateLabel,
  addingTo,
  onPick,
  onClose,
}: {
  groups: EmailFieldGroup[];
  templateLabel: string;
  /** e.g. "Opening message". */
  addingTo: string;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<EmailFieldGroup["group"]>("doc");

  const term = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      groups
        .filter((g) => term || g.group === tab)
        .map((g) => ({
          ...g,
          fields: g.fields.filter((f) => !term || f.label.toLowerCase().includes(term) || f.key.toLowerCase().includes(term)),
        }))
        .filter((g) => g.fields.length),
    [groups, tab, term],
  );

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-h-[88vh] max-w-2xl overflow-hidden"
        // Don't hand focus back to the text box: that would move its cursor to the start before the field goes in.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
          <Icon icon="tabler:table-plus" className="text-2xl text-emerald-700" />
          Add a detail from your records
        </DialogTitle>
        <DialogDescription className="text-xs text-slate-500">
          Pick any detail of the {templateLabel.toLowerCase()}, who it is for, or your company. It goes into{" "}
          <strong className="text-slate-700 dark:text-slate-300">{addingTo}</strong> and is filled in for each email. Once added, it
          shows with the other buttons in every email it fits.
        </DialogDescription>

        <div className="relative">
          <Icon icon="tabler:search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all details, e.g. phone, payment terms, website"
            className={`${inputClass} pl-9`}
            autoFocus
          />
        </div>

        {!term && (
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900" role="tablist">
            {groups.map((g) => (
              <button
                key={g.group}
                type="button"
                role="tab"
                aria-selected={tab === g.group}
                onClick={() => setTab(g.group)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === g.group
                    ? "bg-white text-emerald-800 shadow-sm dark:bg-slate-800 dark:text-emerald-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <Icon icon={GROUP_ICON[g.group]} />
                {g.label}
                <span className="font-normal text-slate-400">{g.fields.length}</span>
              </button>
            ))}
          </div>
        )}

        <div className="-mx-1 max-h-[52vh] space-y-4 overflow-y-auto px-1 pb-1">
          {visible.map((g) => (
            <section key={g.group}>
              {term && (
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Icon icon={GROUP_ICON[g.group]} />
                  {g.label}
                </h3>
              )}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {g.fields.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => onPick(f.key)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-emerald-950/40"
                  >
                    <Icon icon="tabler:plus" className="shrink-0 text-emerald-700" />
                    <span className="truncate">{f.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          {!visible.length && (
            <p className="py-8 text-center text-sm text-slate-500">Nothing matches “{search.trim()}”.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

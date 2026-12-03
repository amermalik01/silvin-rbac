// app/components/hr/leaves/LeaveTypesDialog.tsx

"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import useSWR from "swr";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  LEAVE_COLORS,
  type LeaveColor,
  type LeaveType,
} from "@/types/hr/leave";

import { Hint } from "@/components/ui/hint";
import {
  COLOR_STYLES,
  fetchData,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  sendJson,
} from "./leaveUi";

type Draft = {
  id: string | null;
  name: string;
  days_allowed: string;
  is_paid: boolean;
  color: LeaveColor;
  description: string;
  status: "active" | "inactive";
};

const EMPTY: Draft = {
  id: null,
  name: "",
  days_allowed: "0",
  is_paid: true,
  color: "sky",
  description: "",
  status: "active",
};

type Props = {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
  canDelete: boolean;
};

export default function LeaveTypesDialog({
  open,
  onClose,
  onChanged,
  canDelete,
}: Props) {
  const { data: types, mutate } = useSWR<LeaveType[]>(
    open ? "/api/hr/leave-types" : null,
    fetchData<LeaveType[]>,
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async (next: Draft) => {
    setSaving(true);
    setError("");

    try {
      const body = {
        name: next.name,
        days_allowed: Number(next.days_allowed || 0),
        is_paid: next.is_paid,
        color: next.color,
        description: next.description,
        status: next.status,
      };

      const list = next.id
        ? await sendJson<LeaveType[]>(
            `/api/hr/leave-types/${next.id}`,
            "PUT",
            body,
          )
        : await sendJson<LeaveType[]>("/api/hr/leave-types", "POST", body);

      await mutate(list, { revalidate: false });
      setDraft(null);
      onChanged();
      toast.success(next.id ? "Leave type saved" : "Leave type added");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the leave type",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (type: LeaveType) => {
    if (!confirm(`Delete "${type.name}"? This can't be undone.`)) return;

    try {
      await mutate(
        await sendJson<LeaveType[]>(`/api/hr/leave-types/${type.id}`, "DELETE"),
        { revalidate: false },
      );
      onChanged();
      toast.success("Leave type deleted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete the leave type",
      );
    }
  };

  const toDraft = (t: LeaveType): Draft => ({
    id: t.id,
    name: t.name,
    days_allowed: String(t.days_allowed),
    is_paid: t.is_paid,
    color: t.color,
    description: t.description ?? "",
    status: t.status,
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl gap-0 overflow-y-auto p-0">
        <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <Icon
              icon="tabler:adjustments-horizontal"
              className="text-2xl text-emerald-700"
            />
            Leave types
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-xs text-slate-500">
            The kinds of leave people can ask for, and how many days a year each
            person gets.
          </DialogDescription>
        </div>

        <div className="space-y-2 px-6 py-4">
          {!types ? (
            <div className="h-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ) : (
            types.map((t) =>
              draft?.id === t.id ? (
                <TypeForm
                  key={t.id}
                  draft={draft}
                  onChange={setDraft}
                  onSave={() => void save(draft)}
                  onCancel={() => setDraft(null)}
                  saving={saving}
                  error={error}
                />
              ) : (
                <div
                  key={t.id}
                  className={`flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-700 ${
                    t.status === "inactive" ? "opacity-60" : ""
                  }`}
                >
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${COLOR_STYLES[t.color].dot}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {t.name}
                      {t.status === "inactive" && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:bg-slate-800">
                          Off
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t.days_allowed > 0
                        ? `${t.days_allowed} days a year`
                        : "No yearly limit"}{" "}
                      · {t.is_paid ? "Paid" : "Unpaid"}
                      {t.description ? ` · ${t.description}` : ""}
                    </div>
                  </div>
                  <Hint label="Edit">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setDraft(toDraft(t));
                      }}
                      aria-label="Edit"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                    >
                      <Icon icon="tabler:pencil" className="text-lg" />
                    </button>
                  </Hint>
                  {canDelete && !t.in_use && (
                    <Hint label="Delete">
                      <button
                        type="button"
                        onClick={() => void remove(t)}
                        aria-label="Delete"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Icon icon="tabler:trash" className="text-lg" />
                      </button>
                    </Hint>
                  )}
                </div>
              ),
            )
          )}

          {draft && draft.id === null ? (
            <TypeForm
              draft={draft}
              onChange={setDraft}
              onSave={() => void save(draft)}
              onCancel={() => setDraft(null)}
              saving={saving}
              error={error}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setError("");
                setDraft({ ...EMPTY });
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2.5 text-sm font-semibold text-emerald-800 hover:border-emerald-500 hover:bg-emerald-50/50 dark:border-slate-700 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
            >
              <Icon icon="tabler:plus" />
              Add a leave type
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TypeForm({
  draft,
  onChange,
  onSave,
  onCancel,
  saving,
  error,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  error: string;
}) {
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  return (
    <div className="space-y-3 rounded-lg border border-emerald-300 bg-emerald-50/40 p-3 dark:border-emerald-800 dark:bg-emerald-950/20">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs font-medium text-slate-600 sm:col-span-2 dark:text-slate-400">
          Name
          <input
            autoFocus
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="e.g. Study Leave"
            className={inputClass}
          />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Days per year
          <input
            type="number"
            min={0}
            max={366}
            value={draft.days_allowed}
            onChange={(e) => set({ days_allowed: e.target.value })}
            className={inputClass}
          />
          <span className="block text-[11px] font-normal text-slate-500">
            0 means no limit
          </span>
        </label>
      </div>

      <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
        Short description (optional)
        <input
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="When should people use this?"
          className={inputClass}
        />
      </label>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Colour
          </span>
          {LEAVE_COLORS.map((c) => (
            <Hint key={c} label={COLOR_STYLES[c].label}>
              <button
                type="button"
                onClick={() => set({ color: c })}
                aria-label={COLOR_STYLES[c].label}
                className={`h-6 w-6 rounded-full ${COLOR_STYLES[c].dot} ${
                  draft.color === c
                    ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
                    : ""
                }`}
              />
            </Hint>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={draft.is_paid}
            onChange={(e) => set({ is_paid: e.target.checked })}
            className="h-4 w-4 accent-emerald-700"
          />
          Paid leave
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={draft.status === "active"}
            onChange={(e) =>
              set({ status: e.target.checked ? "active" : "inactive" })
            }
            className="h-4 w-4 accent-emerald-700"
          />
          People can book it
        </label>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={`${secondaryButtonClass} h-9`}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className={`${primaryButtonClass} h-9`}
        >
          <Icon
            icon={saving ? "tabler:loader-2" : "tabler:check"}
            className={saving ? "animate-spin" : ""}
          />
          Save
        </button>
      </div>
    </div>
  );
}

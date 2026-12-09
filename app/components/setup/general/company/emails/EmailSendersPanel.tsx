// app/components/setup/general/company/emails/EmailSendersPanel.tsx
// The company's email addresses by purpose: the name emails show, where replies go, copies and sign-off.

"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "sonner";

import { inputClass, primaryButtonClass, secondaryButtonClass, sendJson } from "@/app/components/hr/leaves/leaveUi";
import type { EmailPurpose, EmailSender } from "@/types/email";

type Form = Pick<EmailSender, "purpose" | "from_name" | "email" | "cc" | "bcc" | "signature">;

const toForm = (s: EmailSender): Form => ({
  purpose: s.purpose,
  from_name: s.from_name,
  email: s.email,
  cc: s.cc,
  bcc: s.bcc,
  signature: s.signature,
});

export default function EmailSendersPanel({
  senders,
  purposes,
  sendingAddress,
  onSaved,
}: {
  senders: EmailSender[];
  purposes: Record<EmailPurpose, { label: string; hint: string; icon: string }>;
  sendingAddress: string;
  onSaved: () => void;
}) {
  const [forms, setForms] = useState<Form[]>(() => senders.map(toForm));
  const [basis, setBasis] = useState(senders);
  const [open, setOpen] = useState<EmailPurpose | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  if (basis !== senders) {
    setBasis(senders);
    setForms(senders.map(toForm));
  }

  const dirty = JSON.stringify(forms) !== JSON.stringify(senders.map(toForm));
  const update = (purpose: EmailPurpose, patch: Partial<Form>) =>
    setForms((all) => all.map((f) => (f.purpose === purpose ? { ...f, ...patch } : f)));

  const save = async () => {
    setProblem("");
    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (const f of forms) {
      const label = purposes[f.purpose].label;
      if (f.email.trim() && !EMAIL.test(f.email.trim())) {
        return setProblem(`${label}: “${f.email.trim()}” isn't a valid email address.`);
      }
      const badCopy = [...f.cc.split(/[,;\s]+/), ...f.bcc.split(/[,;\s]+/)].find((e) => e && !EMAIL.test(e));
      if (badCopy) return setProblem(`${label} copies: “${badCopy}” isn't a valid email address.`);
    }
    setSaving(true);
    try {
      await sendJson("/api/setup/emails/senders", "PUT", { senders: forms });
      toast.success("Email addresses saved");
      onSaved();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
        <Icon icon="tabler:info-circle" className="mt-0.5 shrink-0 text-lg text-emerald-700" />
        <div className="space-y-1">
          <p>
            Each kind of email uses one of these. Customers see the <strong>name</strong>, and when they reply it goes to the{" "}
            <strong>reply address</strong>.
          </p>
          <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80">
            Emails are delivered from {sendingAddress}. To send straight from your own domain, it has to be verified with the
            email service first.
          </p>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {forms.map((f) => {
          const p = purposes[f.purpose];
          const expanded = open === f.purpose;
          return (
            <div key={f.purpose} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50">
                  <Icon icon={p.icon} className="text-lg" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{p.label}</div>
                  <div className="truncate text-xs text-slate-500">{p.hint}</div>
                </div>
                {f.email ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Ready
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    No reply address
                  </span>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Name people see
                  <input value={f.from_name} maxLength={120} onChange={(e) => update(f.purpose, { from_name: e.target.value })} className={inputClass} />
                </label>
                <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Reply address
                  <input
                    type="email"
                    value={f.email}
                    placeholder={`${f.purpose}@yourcompany.com`}
                    onChange={(e) => update(f.purpose, { email: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => setOpen(expanded ? null : f.purpose)}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
              >
                <Icon icon={expanded ? "tabler:chevron-up" : "tabler:chevron-down"} />
                {expanded ? "Fewer options" : "Copies and sign-off"}
                {!expanded && (f.cc || f.bcc || f.signature) && <span className="text-slate-400">· set</span>}
              </button>

              {expanded && (
                <div className="mt-2 space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Always copy (Cc)
                      <input value={f.cc} placeholder="a@x.com, b@x.com" onChange={(e) => update(f.purpose, { cc: e.target.value })} className={inputClass} />
                    </label>
                    <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Hidden copy (Bcc)
                      <input value={f.bcc} placeholder="records@x.com" onChange={(e) => update(f.purpose, { bcc: e.target.value })} className={inputClass} />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    Sign-off <span className="font-normal text-slate-400">(after “Kind regards,”)</span>
                    <textarea
                      value={f.signature}
                      rows={3}
                      maxLength={1000}
                      placeholder={"Sarah Khan\nSales Manager\n+44 20 1234 5678"}
                      onChange={(e) => update(f.purpose, { signature: e.target.value })}
                      className={`${inputClass} h-auto py-2`}
                    />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {problem && (
        <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          <Icon icon="tabler:alert-circle" className="mt-0.5 shrink-0" />
          {problem}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button type="button" disabled={!dirty || saving} onClick={() => void save()} className={primaryButtonClass}>
          <Icon icon={saving ? "tabler:loader-2" : "tabler:device-floppy"} className={saving ? "animate-spin" : ""} />
          {saving ? "Saving…" : dirty ? "Save addresses" : "Saved"}
        </button>
        {dirty && (
          <button type="button" onClick={() => setForms(senders.map(toForm))} className={secondaryButtonClass}>
            Undo changes
          </button>
        )}
      </div>
    </div>
  );
}

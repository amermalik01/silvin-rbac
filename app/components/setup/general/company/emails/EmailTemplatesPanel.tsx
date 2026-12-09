// app/components/setup/general/company/emails/EmailTemplatesPanel.tsx
// Pick a kind of email, change its wording, and watch the preview update as you type.

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import useSWR from "swr";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

import {
  fetchData,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
  sendJson,
} from "@/app/components/hr/leaves/leaveUi";
import EmailPreviewFrame from "@/app/components/shared/email/EmailPreviewFrame";
import FillInField, { type FillInFieldHandle } from "@/app/components/shared/email/FillInField";
import SendDocumentEmailDialog from "@/app/components/shared/email/SendDocumentEmailDialog";
import EmailFieldPicker from "./EmailFieldPicker";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type {
  EmailDocumentOption,
  EmailFieldGroup,
  EmailPreview,
  EmailPurpose,
  EmailSender,
  EmailTemplate,
  EmailTemplateKey,
} from "@/types/email";

export type TemplatesMeta = {
  templates: EmailTemplate[];
  info: Record<EmailTemplateKey, { label: string; badge: string; icon: string; party: "customer" | "supplier" }>;
  purposes: Record<EmailPurpose, { label: string; hint: string; icon: string }>;
  placeholders: { key: string; label: string; hint: string }[];
  /** Table columns that can be added as fill-ins, per template. */
  fields: Record<EmailTemplateKey, EmailFieldGroup[]>;
  sending_address: string;
};

type Draft = Pick<EmailTemplate, "sender_purpose" | "subject" | "heading" | "intro" | "closing">;
type Field = "subject" | "heading" | "intro" | "closing";

const FIELD_NAMES: Record<Field, string> = { subject: "Subject", heading: "Title", intro: "Opening message", closing: "Closing line" };

const toDraft = (t: EmailTemplate): Draft => ({
  sender_purpose: t.sender_purpose,
  subject: t.subject,
  heading: t.heading,
  intro: t.intro,
  closing: t.closing,
});

/** Fill-in words that mean something for each kind of email; the rest are left out to keep it simple. */
const COMMON = ["party_name", "contact_name", "document_no", "total", "document_date", "reference", "company_name", "sender_name"];
const FILL_INS: Record<EmailTemplateKey, string[]> = {
  sales_quote: [...COMMON, "valid_until"],
  sales_order: [...COMMON, "expected_date"],
  sales_invoice: [...COMMON, "due_date"],
  purchase_order: [...COMMON, "expected_date"],
  purchase_invoice: [...COMMON, "supplier_invoice_no", "due_date"],
};

const sameDraft = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);

/** {{doc.x}}, {{party.x}} and {{company.x}} fill-ins used in some wording. */
const FIELD_TOKEN = /\{\{\s*((?:doc|party|company)\.\w+)\s*\}\}/g;
const usedFields = (texts: string[]) => texts.flatMap((t) => [...t.matchAll(FIELD_TOKEN)].map((m) => m[1]));

function money(n: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

function TestDialog({
  templateKey,
  label,
  recordId,
  draft,
  onClose,
}: {
  templateKey: EmailTemplateKey;
  label: string;
  recordId: string | null;
  draft: Draft;
  onClose: () => void;
}) {
  const { data: session } = useSession();
  const [to, setTo] = useState(session?.user?.email ?? "");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  const send = async () => {
    setProblem("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) return setProblem("Enter a valid email address.");
    setSending(true);
    try {
      await sendJson("/api/setup/emails/test", "POST", { template_key: templateKey, to: to.trim(), record_id: recordId, draft });
      toast.success(`Test sent to ${to.trim()}`, { description: "It can take a minute to arrive. Check spam too." });
      onClose();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not send the test");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && !sending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
          <Icon icon="tabler:send" className="text-2xl text-emerald-700" />
          Send a test
        </DialogTitle>
        <DialogDescription className="text-xs text-slate-500">
          A copy of the {label.toLowerCase()} email as shown in the preview, marked [Test]. Unsaved changes are included.
        </DialogDescription>
        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Send to
          <input type="email" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} autoFocus />
        </label>
        {problem && <p className="text-sm text-rose-600">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={sending} className={secondaryButtonClass}>
            Cancel
          </button>
          <button type="button" onClick={() => void send()} disabled={sending} className={primaryButtonClass}>
            <Icon icon={sending ? "tabler:loader-2" : "tabler:send"} className={sending ? "animate-spin" : ""} />
            {sending ? "Sending…" : "Send test"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function EmailTemplatesPanel({
  meta,
  senders,
  onSaved,
}: {
  meta: TemplatesMeta;
  senders: EmailSender[] | undefined;
  onSaved: () => void;
}) {
  const confirm = useConfirm();
  const [selected, setSelected] = useState<EmailTemplateKey>("sales_order");
  const saved = meta.templates.find((t) => t.template_key === selected) ?? meta.templates[0];
  const [draft, setDraft] = useState<Draft>(() => toDraft(saved));
  const [draftFor, setDraftFor] = useState<string>(`${saved.template_key}:${saved.updated_at}`);
  const [recordId, setRecordId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingReal, setSendingReal] = useState(false);
  const [lastField, setLastField] = useState<Field>("intro");
  const [pickingField, setPickingField] = useState(false);
  const fields = useRef<Partial<Record<Field, FillInFieldHandle | null>>>({});
  const fieldGroups = useMemo(() => meta.fields?.[selected] ?? [], [meta.fields, selected]);
  const labels = useMemo(
    () => ({
      ...Object.fromEntries(meta.placeholders.map((p) => [p.key, p.label])),
      ...Object.fromEntries(fieldGroups.flatMap((g) => g.fields.map((f) => [f.key, f.label]))),
    }),
    [meta.placeholders, fieldGroups],
  );

  // When another template is picked (or the saved one changes), start from what is saved.
  const savedKey = `${saved.template_key}:${saved.updated_at}`;
  if (savedKey !== draftFor) {
    setDraftFor(savedKey);
    setDraft(toDraft(saved));
  }

  const dirty = !sameDraft(draft, toDraft(saved));
  const info = meta.info[selected];

  const { data: documents } = useSWR<EmailDocumentOption[], Error>(
    `/api/emails/documents?template_key=${selected}`,
    fetchData<EmailDocumentOption[]>,
  );
  const chosen = documents?.find((d) => d.id === recordId) ?? null;

  /* Live preview, a moment after typing stops. */
  const [preview, setPreview] = useState<EmailPreview>();
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const previewKey = JSON.stringify({ selected, draft, recordId: chosen ? recordId : "" });

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setPreviewLoading(true);
      const body = JSON.parse(previewKey) as { selected: EmailTemplateKey; draft: Draft; recordId: string };
      sendJson<EmailPreview>("/api/emails/preview", "POST", {
        template_key: body.selected,
        record_id: body.recordId || null,
        draft: body.draft.subject.trim() && body.draft.heading.trim() ? body.draft : undefined,
      })
        .then((p) => {
          if (cancelled) return;
          setPreview(p);
          setPreviewError(null);
        })
        .catch((err: unknown) => !cancelled && setPreviewError(err instanceof Error ? err.message : "Could not build the preview"))
        .finally(() => !cancelled && setPreviewLoading(false));
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [previewKey]);

  const pick = (key: EmailTemplateKey) => {
    if (key === selected) return;
    setSelected(key);
    setRecordId("");
  };

  const change = <K extends keyof Draft>(field: K, value: Draft[K]) => setDraft((d) => ({ ...d, [field]: value }));

  const insertPlaceholder = (key: string) => fields.current[lastField]?.insert(key);

  // Details picked with "Add new", in any template, show as buttons in every template they fit.
  const extraChips = useMemo(() => {
    const texts = [
      ...meta.templates.flatMap((t) => [t.subject, t.heading, t.intro, t.closing]),
      draft.subject,
      draft.heading,
      draft.intro,
      draft.closing,
    ];
    return [...new Set(usedFields(texts))].filter((k) => k in labels);
  }, [meta.templates, draft, labels]);

  const pickField = (key: string) => {
    setPickingField(false);
    // Once the dialog has gone, put the chip where the cursor was.
    window.setTimeout(() => insertPlaceholder(key), 0);
  };

  const save = async () => {
    if (!draft.subject.trim() || !draft.heading.trim()) {
      toast.error("Add a subject and a heading first.");
      return;
    }
    setSaving(true);
    try {
      await sendJson(`/api/setup/emails/templates/${selected}`, "PUT", draft);
      toast.success(`${info.label} email saved`);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const restore = async () => {
    const ok = await confirm({
      title: "Use the default wording?",
      description: `The ${info.label.toLowerCase()} email goes back to the built-in subject, heading and text. You can change it again any time.`,
      confirmLabel: "Use default",
    });
    if (!ok) return;
    try {
      await sendJson(`/api/setup/emails/templates/${selected}/reset`, "POST");
      toast.success("Default wording is back");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore");
    }
  };

  const senderFor = (purpose: EmailPurpose) => senders?.find((s) => s.purpose === purpose);
  const currentSender = senderFor(draft.sender_purpose);

  const field = (label: string, name: Field, hint?: string, multiline?: boolean) => (
    <div className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
      <span className="flex items-center justify-between gap-2">
        {label}
        {hint && <span className="font-normal text-slate-400">{hint}</span>}
      </span>
      <FillInField
        ref={(h) => {
          fields.current[name] = h;
        }}
        ariaLabel={label}
        value={draft[name]}
        labels={labels}
        multiline={multiline}
        maxLength={name === "intro" ? 4000 : name === "subject" ? 250 : name === "heading" ? 200 : 2000}
        onChange={(v) => change(name, v)}
        onFocus={() => setLastField(name)}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Kinds of email */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {meta.templates.map((t) => {
          const i = meta.info[t.template_key];
          const active = t.template_key === selected;
          return (
            <button
              key={t.template_key}
              type="button"
              onClick={() => pick(t.template_key)}
              className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                active
                  ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:bg-emerald-950/30"
                  : "border-slate-200 bg-white hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  active ? "bg-emerald-800 text-white" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50"
                }`}
              >
                <Icon icon={i.icon} className="text-lg" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{i.label}</span>
                <span className="block text-[11px] text-slate-500">
                  {t.is_default ? "Default wording" : "Your wording"} · to {i.party}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* Editor */}
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Comes from
              <select
                value={draft.sender_purpose}
                onChange={(e) => change("sender_purpose", e.target.value as EmailPurpose)}
                className={selectClass}
              >
                {(Object.keys(meta.purposes) as EmailPurpose[]).map((p) => {
                  const s = senderFor(p);
                  return (
                    <option key={p} value={p}>
                      {meta.purposes[p].label}
                      {s?.email ? ` – ${s.email}` : " – no address yet"}
                    </option>
                  );
                })}
              </select>
            </label>
            {currentSender && !currentSender.email && (
              <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <Icon icon="tabler:alert-triangle" className="mt-0.5 shrink-0 text-sm" />
                The {meta.purposes[draft.sender_purpose].label} address is empty, so customers can&apos;t reply. Add it under Email addresses.
              </p>
            )}
            {field("Subject", "subject", "what people see in their inbox")}
            {field("Title", "heading", "the big words at the top")}
            {field("Opening message", "intro", "press Enter twice for a new paragraph", true)}
            {field("Closing line", "closing", "just before your sign-off", true)}
            <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-900">
              <Icon icon="tabler:file-type-pdf" className="shrink-0 text-2xl text-emerald-700" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">The {info.label.toLowerCase()} goes as a PDF</span>
                <span className="block text-xs text-slate-500">Items, prices and totals are in the attached PDF, not in the email itself.</span>
              </span>
              <a
                href={`/api/emails/pdf?template_key=${selected}${chosen ? `&record_id=${recordId}` : ""}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                See the PDF
                <Icon icon="tabler:external-link" />
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
            <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Icon icon="tabler:hand-click" className="text-emerald-700" />
              Add details that change for each email
            </div>
            <p className="mb-2.5 text-xs text-slate-500">
              Click a box above where you want it, then click a button below. It is swapped for the real detail when the email is
              sent, for example the customer&apos;s name. Adding to: <strong className="text-slate-700 dark:text-slate-300">{FIELD_NAMES[lastField]}</strong>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                ...meta.placeholders.filter((p) => FILL_INS[selected].includes(p.key)),
                ...extraChips.map((k) => ({ key: k, label: labels[k], hint: "Added from your records" })),
              ].map((p) => (
                <button
                  key={p.key}
                  type="button"
                  title={p.hint}
                  aria-label={`Add ${p.label}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertPlaceholder(p.key)}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 shadow-sm transition hover:border-emerald-600 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  <Icon icon="tabler:plus" className="text-[11px]" />
                  {p.label}
                </button>
              ))}
              {fieldGroups.length > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setPickingField(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-emerald-600 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <Icon icon="tabler:table-plus" className="text-[13px]" />
                  Add new
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!dirty || saving} onClick={() => void save()} className={primaryButtonClass}>
              <Icon icon={saving ? "tabler:loader-2" : "tabler:device-floppy"} className={saving ? "animate-spin" : ""} />
              {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
            </button>
            {dirty && (
              <button type="button" onClick={() => setDraft(toDraft(saved))} className={secondaryButtonClass}>
                Undo changes
              </button>
            )}
            <button type="button" onClick={() => setTesting(true)} className={secondaryButtonClass}>
              <Icon icon="tabler:send" />
              Send a test
            </button>
            {!saved.is_default && (
              <button
                type="button"
                onClick={() => void restore()}
                className="ml-auto text-xs font-semibold text-slate-500 underline-offset-2 hover:text-emerald-800 hover:underline"
              >
                Use default wording
              </button>
            )}
          </div>
        </div>

        {/* Preview */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="shrink-0">Preview with</span>
              <select value={chosen ? recordId : ""} onChange={(e) => setRecordId(e.target.value)} className={`${selectClass} h-9`}>
                <option value="">Sample {info.label.toLowerCase()}</option>
                {(documents ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.document_no} · {d.party_name || "—"} · {money(d.total, d.currency)}
                  </option>
                ))}
              </select>
            </label>
            {chosen && (
              <button
                type="button"
                disabled={dirty}
                title={dirty ? "Save your changes first" : undefined}
                onClick={() => setSendingReal(true)}
                className={`${primaryButtonClass} h-9`}
              >
                <Icon icon="tabler:mail-forward" />
                Email {chosen.document_no}
              </button>
            )}
          </div>
          <EmailPreviewFrame
            preview={preview}
            loading={previewLoading}
            error={previewError}
            pdfHref={`/api/emails/pdf?template_key=${selected}${chosen ? `&record_id=${recordId}` : ""}`}
          />
          <p className="text-[11px] text-slate-500">
            Sent from {meta.sending_address} under your company&apos;s name. Replies go to the address set under Email addresses.
          </p>
        </div>
      </div>

      {pickingField && (
        <EmailFieldPicker
          groups={fieldGroups}
          templateLabel={info.label}
          addingTo={FIELD_NAMES[lastField]}
          onPick={pickField}
          onClose={() => setPickingField(false)}
        />
      )}
      {testing && (
        <TestDialog
          templateKey={selected}
          label={info.label}
          recordId={chosen ? recordId : null}
          draft={draft}
          onClose={() => setTesting(false)}
        />
      )}
      {sendingReal && chosen && (
        <SendDocumentEmailDialog
          templateKey={selected}
          recordId={chosen.id}
          title={`${info.label} ${chosen.document_no}`}
          onClose={() => setSendingReal(false)}
          onSent={onSaved}
        />
      )}
    </div>
  );
}

// app/components/setup/general/company/emails/CompanyEmailsTab.tsx
// Company setup → Emails: templates (with live preview), sender addresses and the sent log.

"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import useSWR from "swr";

import { fetchData } from "@/app/components/hr/leaves/leaveUi";
import type { EmailLogEntry, EmailSender } from "@/types/email";

import EmailLogPanel from "./EmailLogPanel";
import EmailSendersPanel from "./EmailSendersPanel";
import EmailTemplatesPanel, { type TemplatesMeta } from "./EmailTemplatesPanel";

type Section = "templates" | "senders" | "log";

const SECTIONS: { key: Section; label: string; icon: string }[] = [
  { key: "templates", label: "Email templates", icon: "tabler:template" },
  { key: "senders", label: "Email addresses", icon: "tabler:at" },
  { key: "log", label: "Sent emails", icon: "tabler:history" },
];

export default function CompanyEmailsTab() {
  const [section, setSection] = useState<Section>("templates");
  const meta = useSWR<TemplatesMeta, Error>("/api/setup/emails/templates", fetchData<TemplatesMeta>);
  const senders = useSWR<EmailSender[], Error>("/api/setup/emails/senders", fetchData<EmailSender[]>);
  const log = useSWR<EmailLogEntry[], Error>(section === "log" ? "/api/setup/emails/log" : null, fetchData<EmailLogEntry[]>);

  const refresh = () => {
    void meta.mutate();
    void senders.mutate();
    void log.mutate();
  };

  const error = meta.error ?? senders.error;
  const missingAddresses = senders.data?.filter((s) => !s.email && s.purpose !== "hr" && s.purpose !== "support").length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSection(s.key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              section === s.key
                ? "bg-emerald-800 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-300 hover:ring-emerald-500 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
            }`}
          >
            <Icon icon={s.icon} className="text-sm" />
            {s.label}
            {s.key === "senders" && missingAddresses > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">{missingAddresses}</span>
            )}
          </button>
        ))}
      </div>

      {error ? (
        <p className="py-10 text-center text-sm text-rose-600">{error.message}</p>
      ) : !meta.data || !senders.data ? (
        <div className="space-y-3">
          <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-96 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
      ) : section === "templates" ? (
        <EmailTemplatesPanel meta={meta.data} senders={senders.data} onSaved={refresh} />
      ) : section === "senders" ? (
        <EmailSendersPanel
          senders={senders.data}
          purposes={meta.data.purposes}
          sendingAddress={meta.data.sending_address}
          onSaved={refresh}
        />
      ) : (
        <EmailLogPanel rows={log.data} error={log.error?.message ?? null} labels={meta.data.info} />
      )}
    </div>
  );
}

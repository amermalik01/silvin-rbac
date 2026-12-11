// lib/services/data-migration/prospect-import.service.ts
// Data Migration → Prospects (CRM): saves rows from the General, Contact, Location and Notes templates.
//
// All-or-nothing: the whole file is saved in one transaction. If any row fails, or the person
// cancels, everything is rolled back and every problem row is reported. Importing the same file again is safe:
//   General   – matched on Prospect Code, updates that prospect
//   Contact   – matched on Prospect Code + Contact Name, updates that contact
//   Location  – matched on Prospect Code + Location Name, updates that address
//   Notes     – an identical note on the same day is not added twice
// Empty cells never wipe a value that is already saved.

import type { PoolClient } from "pg";

import { text } from "@/lib/import/values";
import {
  amount,
  date,
  email,
  moveNumberSeriesPast,
  oneOf,
  optionalYesNo,
  required,
  RowError,
  runAllOrNothing,
  SetupLookups,
  type ImportRunEvents,
  type ImportUser,
  type Values,
} from "@/lib/services/data-migration/shared";
import type { ImportResult, ImportRow } from "@/types/import";

export const PROSPECT_IMPORT_TARGETS = ["crm_general", "crm_contact", "crm_location", "crm_notes"] as const;
export type ProspectImportTarget = (typeof PROSPECT_IMPORT_TARGETS)[number];

const STATUSES = ["New", "Contacted", "Interested", "Qualified", "Proposal", "Negotiation", "Lost"] as const;
const PRIORITIES = ["Low", "Medium", "High"] as const;


interface ProspectRef {
  id: string;
  status: string;
  converted: boolean;
}

/** Lookups loaded once per import. */
class Lookups extends SetupLookups {
  private sources?: Map<string, string>;
  private prospects = new Map<string, ProspectRef | null>();

  /** Returns the source as it is spelled in Setup. */
  async source(name: string): Promise<string> {
    if (!this.sources) {
      const { rows } = await this.client.query<{ name: string }>(
        `SELECT name FROM crm_sources WHERE company_id = $1`,
        [this.companyId],
      );
      this.sources = new Map(rows.map((r) => [r.name.toLowerCase(), r.name]));
    }
    const saved = this.sources.get(name.toLowerCase());
    if (!saved) throw new RowError(`Source "${name}" isn't set up. Add it in Setup › Sales › Sources, or leave it empty.`);
    return saved;
  }

  async prospect(code: string): Promise<ProspectRef | null> {
    const key = code.toUpperCase();
    if (!this.prospects.has(key)) {
      const { rows } = await this.client.query<{ id: string; status: string; converted_party_id: string | null }>(
        `SELECT id, status, converted_party_id FROM prospects WHERE company_id = $1 AND UPPER(prospect_no) = $2 LIMIT 1`,
        [this.companyId, key],
      );
      const row = rows[0];
      this.prospects.set(key, row ? { id: row.id, status: row.status, converted: !!row.converted_party_id } : null);
    }
    return this.prospects.get(key) ?? null;
  }

  remember(code: string, ref: ProspectRef) {
    this.prospects.set(code.toUpperCase(), ref);
  }

  forget(code: string) {
    this.prospects.delete(code.toUpperCase());
  }
}

/* --------------------------------------------------------------------- helpers */

async function findProspect(lookups: Lookups, values: Values): Promise<ProspectRef> {
  const code = required(values, "Prospect Code");
  const prospect = await lookups.prospect(code);
  if (!prospect) throw new RowError(`There is no prospect with code ${code}. Import it in General first.`);
  if (prospect.converted) throw new RowError(`Prospect ${code} is already a customer, so it can't be changed here.`);
  return prospect;
}

/* --------------------------------------------------------------------- General */

async function saveGeneral(client: PoolClient, lookups: Lookups, user: ImportUser, values: Values): Promise<string> {
  const code = required(values, "Prospect Code");
  if (code.length > 50) throw new RowError("Prospect Code is too long (50 characters at most)");
  const name = required(values, "Company Name");

  const status = oneOf(text(values["Status"]), STATUSES, "Status");
  const priority = oneOf(text(values["Priority"]), PRIORITIES, "Priority");
  const dealValue = amount(values, "Estimated Deal Value");

  const currencyCode = text(values["Currency"]);
  const vatName = text(values["VAT Business Group"]);
  const sourceName = text(values["Source"]);
  const currencyId = currencyCode ? await lookups.currency(currencyCode) : null;
  const vatGroupId = vatName ? await lookups.vatGroup(vatName) : null;
  const source = sourceName ? await lookups.source(sourceName) : null;
  const followUp = date(values, "Next Follow-up Date");
  const lostReason = text(values["Lost Reason"]);

  const existing = await lookups.prospect(code);

  if (!existing) {
    const finalStatus = status ?? "New";
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO prospects (
         company_id, prospect_no, company_name, website, status, source, priority,
         estimated_deal_value, currency_id, vat_business_group_id, next_follow_up_at,
         description, lost_reason, created_by, updated_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14)
       RETURNING id`,
      [
        user.companyId, code, name, text(values["Website"]), finalStatus, source, priority ?? "Medium",
        dealValue ?? 0, currencyId, vatGroupId, followUp, text(values["Description"]),
        finalStatus === "Lost" ? lostReason : null, user.userId,
      ],
    );
    await client.query(
      `INSERT INTO prospect_status_history (company_id, prospect_id, previous_status, new_status, changed_by, remarks)
       VALUES ($1, $2, NULL, $3, $4, 'Imported from Excel.')`,
      [user.companyId, rows[0].id, finalStatus, user.userId],
    );
    lookups.remember(code, { id: rows[0].id, status: finalStatus, converted: false });
    return code;
  }

  if (existing.converted) throw new RowError(`Prospect ${code} is already a customer, so it can't be changed here.`);

  const finalStatus = status ?? existing.status;
  await client.query(
    `UPDATE prospects SET
       company_name = $3,
       website = COALESCE($4, website),
       status = $5::varchar,
       source = COALESCE($6, source),
       priority = COALESCE($7, priority),
       estimated_deal_value = COALESCE($8, estimated_deal_value),
       currency_id = COALESCE($9, currency_id),
       vat_business_group_id = COALESCE($10, vat_business_group_id),
       next_follow_up_at = COALESCE($11, next_follow_up_at),
       description = COALESCE($12, description),
       lost_reason = CASE WHEN $5::varchar = 'Lost' THEN COALESCE($13, lost_reason) ELSE NULL END,
       updated_by = $14,
       updated_at = NOW()
     WHERE id = $1 AND company_id = $2`,
    [
      existing.id, user.companyId, name, text(values["Website"]), finalStatus, source, priority,
      dealValue, currencyId, vatGroupId, followUp, text(values["Description"]), lostReason, user.userId,
    ],
  );
  if (finalStatus !== existing.status) {
    await client.query(
      `INSERT INTO prospect_status_history (company_id, prospect_id, previous_status, new_status, changed_by, remarks)
       VALUES ($1, $2, $3, $4, $5, 'Updated from Excel import.')`,
      [user.companyId, existing.id, existing.status, finalStatus, user.userId],
    );
    lookups.remember(code, { ...existing, status: finalStatus });
  }
  return code;
}

/* --------------------------------------------------------------------- Contact */

async function saveContact(client: PoolClient, lookups: Lookups, user: ImportUser, values: Values) {
  const prospect = await findProspect(lookups, values);
  const name = required(values, "Contact Name");
  const primary = optionalYesNo(values, "Primary Contact");
  const fields = [
    text(values["Job Title"]),
    email(values, "Email"),
    text(values["Phone"]),
    text(values["Mobile"]),
    text(values["Notes"]),
  ];

  if (primary) {
    await client.query(
      `UPDATE prospect_contacts SET is_primary = FALSE, updated_at = NOW()
        WHERE company_id = $1 AND prospect_id = $2 AND is_primary AND LOWER(name) <> LOWER($3)`,
      [user.companyId, prospect.id, name],
    );
  }

  const updated = await client.query(
    `UPDATE prospect_contacts SET
       job_title = COALESCE($4, job_title), email = COALESCE($5, email), phone = COALESCE($6, phone),
       mobile = COALESCE($7, mobile), notes = COALESCE($8, notes),
       is_primary = COALESCE($9, is_primary), updated_at = NOW()
     WHERE id = (SELECT id FROM prospect_contacts
                  WHERE company_id = $1 AND prospect_id = $2 AND LOWER(name) = LOWER($3)
                  ORDER BY created_at LIMIT 1)`,
    [user.companyId, prospect.id, name, ...fields, primary],
  );
  if (updated.rowCount) return;

  await client.query(
    `INSERT INTO prospect_contacts (company_id, prospect_id, name, job_title, email, phone, mobile, notes, is_primary)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [user.companyId, prospect.id, name, ...fields, primary ?? false],
  );
}

/* --------------------------------------------------------------------- Location */

async function saveLocation(client: PoolClient, lookups: Lookups, user: ImportUser, values: Values) {
  const prospect = await findProspect(lookups, values);
  const label = required(values, "Location Name");
  const main = optionalYesNo(values, "Main Address");
  const fields = [
    required(values, "Address Line 1"),
    text(values["Address Line 2"]),
    text(values["City"]),
    text(values["County"]),
    text(values["Country"]),
    text(values["Postcode"]),
    text(values["Phone"]),
    email(values, "Email"),
  ];
  const billing = optionalYesNo(values, "Billing Address");
  const delivery = optionalYesNo(values, "Delivery Address");

  if (main) {
    await client.query(
      `UPDATE prospect_addresses SET is_primary = FALSE, updated_at = NOW()
        WHERE company_id = $1 AND prospect_id = $2 AND is_primary AND LOWER(COALESCE(label, '')) <> LOWER($3)`,
      [user.companyId, prospect.id, label],
    );
  }

  const updated = await client.query(
    `UPDATE prospect_addresses SET
       address_1 = $4, address_2 = COALESCE($5, address_2), city = COALESCE($6, city), state = COALESCE($7, state),
       country = COALESCE($8, country), postcode = COALESCE($9, postcode), phone = COALESCE($10, phone),
       email = COALESCE($11, email), is_primary = COALESCE($12, is_primary),
       is_billing = COALESCE($13, is_billing), is_shipping = COALESCE($14, is_shipping), updated_at = NOW()
     WHERE id = (SELECT id FROM prospect_addresses
                  WHERE company_id = $1 AND prospect_id = $2 AND LOWER(COALESCE(label, '')) = LOWER($3)
                  ORDER BY created_at LIMIT 1)`,
    [user.companyId, prospect.id, label, ...fields, main, billing, delivery],
  );
  if (updated.rowCount) return;

  await client.query(
    `INSERT INTO prospect_addresses (
       company_id, prospect_id, label, address_1, address_2, city, state, country, postcode, phone, email,
       is_primary, is_billing, is_shipping
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [user.companyId, prospect.id, label, ...fields, main ?? false, billing ?? false, delivery ?? false],
  );
}

/* --------------------------------------------------------------------- Notes */

async function saveNote(client: PoolClient, lookups: Lookups, user: ImportUser, values: Values) {
  const prospect = await findProspect(lookups, values);
  const content = required(values, "Note");
  const title = text(values["Title"]) ?? "General Note Entry";
  const day = date(values, "Note Date");
  const author = text(values["Written By"]) ?? user.userName;

  const duplicate = await client.query(
    `SELECT 1 FROM prospect_notes
      WHERE company_id = $1 AND prospect_id = $2 AND content = $3 AND title = $4
        AND created_at::date = COALESCE($5::date, CURRENT_DATE)
      LIMIT 1`,
    [user.companyId, prospect.id, content, title, day],
  );
  if (duplicate.rowCount) return;

  await client.query(
    `INSERT INTO prospect_notes (company_id, prospect_id, author_id, author, title, content, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE(($7::date + TIME '12:00')::timestamptz, NOW()))`,
    [user.companyId, prospect.id, user.userId, author.slice(0, 255), title.slice(0, 255), content, day],
  );
}

/* --------------------------------------------------------------------- run */

/** Saves the whole file: every row, or none (see shared.ts). */
export function importProspectRows(
  target: ProspectImportTarget,
  rows: ImportRow[],
  user: ImportUser,
  events: ImportRunEvents,
): Promise<ImportResult> {
  return runAllOrNothing(target, rows, events, (client) => {
    const lookups = new Lookups(client, user.companyId);
    const savedCodes: string[] = [];
    return {
      save: async (row) => {
        if (target === "crm_general") savedCodes.push(await saveGeneral(client, lookups, user, row.values));
        else if (target === "crm_contact") await saveContact(client, lookups, user, row.values);
        else if (target === "crm_location") await saveLocation(client, lookups, user, row.values);
        else await saveNote(client, lookups, user, row.values);
      },
      // A failed General row may have been remembered as saved; forget it so later rows look it up again.
      rowFailed: (row) => {
        const code = target === "crm_general" ? text(row.values["Prospect Code"]) : null;
        if (code) lookups.forget(code);
      },
      finish: () => moveNumberSeriesPast(client, user.companyId, "prospect", savedCodes),
    };
  });
}

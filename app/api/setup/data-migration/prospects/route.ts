// app/api/setup/data-migration/prospects/route.ts
// Data Migration → Prospects (CRM). The whole file is saved in one transaction (all rows or none);
// progress streams back while it runs, and cancelling rolls everything back.

import { withPermission } from "@/lib/auth/authorize";
import { importProspectRows, PROSPECT_IMPORT_TARGETS } from "@/lib/services/data-migration/prospect-import.service";
import { streamImport } from "@/lib/services/data-migration/stream";

export const dynamic = "force-dynamic";
/** Large files take a while; the transaction has to finish inside one request. */
export const maxDuration = 300;

export const POST = withPermission("dm_crm.create", (request, _context: unknown, auth) =>
  streamImport(request, auth, PROSPECT_IMPORT_TARGETS, importProspectRows),
);

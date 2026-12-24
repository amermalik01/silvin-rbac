// app/api/uploadthing/core.ts

import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";

import { TEMPLATE_INFO } from "@/lib/email/defaults";
import { authorize } from "@/lib/auth/authorize";
import { authorizeSelf } from "@/lib/auth/self";
import { AttachmentError, authorizeAttachment } from "@/lib/services/attachments/attachment-access";
import { EMAIL_SOURCES, EMAIL_TEMPLATE_KEYS } from "@/types/email";
import { AttachmentService } from "@/lib/services/attachments/attachment.service";
import { EmployeeDocumentService } from "@/lib/services/hr/employee-document.service";
import { ExpenseError } from "@/lib/services/hr/expense-error";
import { ExpenseReceiptService } from "@/lib/services/hr/expense-receipt.service";
import { myDocumentUploadSchema } from "@/lib/validations/hr/employee-document.schema";
import { runQuery } from "@/lib/db";

const f = createUploadthing();

/** Files that can be kept on a record. */
const DOCUMENT_TYPES = {
  pdf: { maxFileSize: "16MB", maxFileCount: 5 },
  image: { maxFileSize: "8MB", maxFileCount: 5 },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    maxFileSize: "16MB",
    maxFileCount: 5,
  },
  "application/vnd.ms-excel": { maxFileSize: "16MB", maxFileCount: 5 },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    maxFileSize: "16MB",
    maxFileCount: 5,
  },
  "application/msword": { maxFileSize: "16MB", maxFileCount: 5 },
  "text/plain": { maxFileSize: "2MB", maxFileCount: 5 },
} as const;

/** The signed-in person's own employee record, for files they add themselves. */
async function ownEmployee(): Promise<{ userId: string; companyId: string; employeeId: string }> {
  const self = await authorizeSelf();
  if (!self.ok) throw new UploadThingError("Unauthorized");

  const employeeId = await EmployeeDocumentService.myEmployeeId(self.ctx);
  if (!employeeId) throw new UploadThingError("Your login isn't linked to an employee record");

  return { userId: self.ctx.userId, companyId: self.ctx.companyId, employeeId };
}

async function saveEmployeePhoto(companyId: string, employeeId: string, photoUrl: string): Promise<void> {
  await runQuery(`UPDATE employees SET photo_url = $3, updated_at = now() WHERE id = $1 AND company_id = $2`, [
    employeeId,
    companyId,
    photoUrl,
  ]);
}

export const OurFileRouter = {
  attachmentUploader: f(DOCUMENT_TYPES)
    .input(
      z.object({
        module: z.string().min(1).max(50),
        recordId: z.guid(),
        folder: z.string().max(100).optional().default("General"),
      }),
    )
    .middleware(async ({ input }) => {
      // Who may add files is decided per module (permissions, record scope, record still open).
      try {
        const ctx = await authorizeAttachment(input.module, input.recordId, "upload");

        return {
          companyId: ctx.companyId,
          userId: ctx.userId,
          module: input.module,
          recordId: input.recordId,
          folder: input.folder,
        };
      } catch (err) {
        if (err instanceof AttachmentError) throw new UploadThingError(err.message);
        throw err;
      }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const fileUrl = file.ufsUrl ?? file.url;

      try {
        const attachmentId = await AttachmentService.add(
          { userId: metadata.userId, companyId: metadata.companyId, scope: "own", isAdmin: false },
          {
            module: metadata.module,
            recordId: metadata.recordId,
            folder: metadata.folder || "General",
            fileName: file.name,
            fileKey: file.key,
            filePath: fileUrl,
            fileSize: file.size,
            mimeType: file.type,
          },
        );

        return { attachmentId, fileKey: file.key, fileUrl };
      } catch (error) {
        console.error("Failed to save attachment:", error);
        throw new UploadThingError("File uploaded but attachment record could not be saved");
      }
    }),

  // Employee profile photo (General tab). Same rights as adding the employee's documents.
  employeePhoto: f({ image: { maxFileSize: "2MB", maxFileCount: 1 } })
    .input(z.object({ employeeId: z.guid() }))
    .middleware(async ({ input }) => {
      try {
        const ctx = await authorizeAttachment("employee", input.employeeId, "upload");
        return { companyId: ctx.companyId, employeeId: input.employeeId };
      } catch (err) {
        if (err instanceof AttachmentError) throw new UploadThingError(err.message);
        throw err;
      }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const photoUrl = file.ufsUrl ?? file.url;
      await saveEmployeePhoto(metadata.companyId, metadata.employeeId, photoUrl);
      return { photoUrl };
    }),

  // Employee Portal: my own photo (My Profile) and my own documents (My Documents). Always the person's own
  // record, so nothing about whose record it is comes from the browser.
  myPhoto: f({ image: { maxFileSize: "2MB", maxFileCount: 1 } })
    .middleware(ownEmployee)
    .onUploadComplete(async ({ metadata, file }) => {
      const photoUrl = file.ufsUrl ?? file.url;
      await saveEmployeePhoto(metadata.companyId, metadata.employeeId, photoUrl);
      return { photoUrl };
    }),

  myDocument: f(DOCUMENT_TYPES)
    .input(myDocumentUploadSchema)
    .middleware(async ({ input }) => ({ ...(await ownEmployee()), ...input }))
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        await EmployeeDocumentService.addMine(
          metadata,
          { name: file.name, key: file.key, url: file.ufsUrl ?? file.url, size: file.size, type: file.type },
          { category: metadata.category, expiry_date: metadata.expiry_date },
        );
        return { saved: true };
      } catch (error) {
        console.error("Failed to save document:", error);
        throw new UploadThingError("File uploaded but the document could not be saved");
      }
    }),

  // A receipt for one line of an expense claim that can still be changed (Employee Portal and HR → Expenses).
  expenseReceipt: f({
    pdf: { maxFileSize: "8MB", maxFileCount: 10 },
    "image/jpeg": { maxFileSize: "8MB", maxFileCount: 10 },
    "image/png": { maxFileSize: "8MB", maxFileCount: 10 },
  })
    .input(z.object({ claimId: z.guid(), lineId: z.guid() }))
    .middleware(async ({ input }) => {
      try {
        return { ...(await ExpenseReceiptService.authorizeUpload(input.claimId, input.lineId)), ...input };
      } catch (err) {
        if (err instanceof ExpenseError) throw new UploadThingError(err.message);
        throw err;
      }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        const receiptId = await ExpenseReceiptService.add(metadata, {
          name: file.name,
          key: file.key,
          url: file.ufsUrl ?? file.url,
          size: file.size,
          type: file.type,
        });
        return { receiptId };
      } catch (error) {
        console.error("Failed to save receipt:", error);
        throw new UploadThingError("File uploaded but the receipt could not be saved");
      }
    }),

  // Extra files added to an email (price list, terms…). They are not saved on the record:
  // the link is only used to attach the file when the email goes out.
  emailAttachment: f({
    pdf: { maxFileSize: "16MB", maxFileCount: 5 },
    image: { maxFileSize: "8MB", maxFileCount: 5 },
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/vnd.ms-excel": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { maxFileSize: "16MB", maxFileCount: 5 },
    "application/msword": { maxFileSize: "16MB", maxFileCount: 5 },
    "text/plain": { maxFileSize: "2MB", maxFileCount: 5 },
    "text/csv": { maxFileSize: "4MB", maxFileCount: 5 },
  })
    .input(z.object({ template_key: z.enum(EMAIL_TEMPLATE_KEYS), source: z.enum(EMAIL_SOURCES).optional() }))
    .middleware(async ({ input }) => {
      // The same people who may email this kind of document.
      const access = await authorize(input.source === "prospect_offer" ? "prospect_offer.view" : TEMPLATE_INFO[input.template_key].permission);
      if (!access.ok) throw new UploadThingError("You don't have permission to email this document");
      return { companyId: access.ctx.companyId, userId: access.ctx.userId };
    })
    .onUploadComplete(async ({ file }) => ({
      url: file.ufsUrl ?? file.url,
      name: file.name,
      size: file.size,
      type: file.type,
    })),
} satisfies FileRouter;

export type OurFileRouter = typeof OurFileRouter;

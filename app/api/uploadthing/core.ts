// app/api/uploadthing/core.ts

import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";

import { TEMPLATE_INFO } from "@/lib/email/defaults";
import { authorize } from "@/lib/auth/authorize";
import { AttachmentError, authorizeAttachment } from "@/lib/services/attachments/attachment-access";
import { EMAIL_SOURCES, EMAIL_TEMPLATE_KEYS } from "@/types/email";
import { AttachmentService } from "@/lib/services/attachments/attachment.service";
import { runQuery } from "@/lib/db";

const f = createUploadthing();

export const OurFileRouter = {
  attachmentUploader: f({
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
  })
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
      await runQuery(
        `UPDATE employees SET photo_url = $3, updated_at = now() WHERE id = $1 AND company_id = $2`,
        [metadata.employeeId, metadata.companyId, photoUrl],
      );
      return { photoUrl };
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

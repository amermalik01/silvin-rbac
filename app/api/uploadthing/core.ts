// app/api/uploadthing/core.ts

import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";

import { AttachmentError, authorizeAttachment } from "@/lib/services/attachments/attachment-access";
import { AttachmentService } from "@/lib/services/attachments/attachment.service";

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
} satisfies FileRouter;

export type OurFileRouter = typeof OurFileRouter;

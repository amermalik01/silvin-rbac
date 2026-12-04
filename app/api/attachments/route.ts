// app/api/attachments/route.ts
// Files on one record of any module. Who may see them is decided per module in attachment-access.

import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeAttachment } from "@/lib/services/attachments/attachment-access";
import { AttachmentService } from "@/lib/services/attachments/attachment.service";

import { attachmentErrorResponse } from "./_shared";

const querySchema = z.object({
  module: z.string().min(1, "Choose a module").max(50),
  record_id: z.guid("Unknown record"),
});

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const { module: moduleName, record_id } = querySchema.parse({
      module: params.get("module") ?? "",
      record_id: params.get("record_id") ?? "",
    });

    const ctx = await authorizeAttachment(moduleName, record_id, "view");

    return NextResponse.json({ data: await AttachmentService.list(ctx, moduleName, record_id) });
  } catch (err) {
    return attachmentErrorResponse(err, "Could not load the attachments");
  }
}

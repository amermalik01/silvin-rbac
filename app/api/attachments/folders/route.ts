// app/api/attachments/folders/route.ts

import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeAttachmentModule } from "@/lib/services/attachments/attachment-access";
import { AttachmentService } from "@/lib/services/attachments/attachment.service";

import { attachmentErrorResponse } from "../_shared";

export async function GET(req: Request) {
  try {
    const moduleName = z.string().min(1, "Choose a module").max(50).parse(new URL(req.url).searchParams.get("module") ?? "");
    const ctx = await authorizeAttachmentModule(moduleName);

    return NextResponse.json({ folders: await AttachmentService.folders(ctx, moduleName) });
  } catch (err) {
    return attachmentErrorResponse(err, "Could not load the folders");
  }
}

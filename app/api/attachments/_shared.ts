// app/api/attachments/_shared.ts

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { AttachmentError } from "@/lib/services/attachments/attachment-access";

export function attachmentErrorResponse(err: unknown, fallback: string): NextResponse {
  if (err instanceof ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message ?? fallback }, { status: 400 });
  }

  if (err instanceof AttachmentError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  console.error("[ATTACHMENTS]", err);

  return NextResponse.json({ error: fallback }, { status: 500 });
}

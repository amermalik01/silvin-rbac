// app/api/emails/_shared.ts

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { authorize, type AuthorizeResult } from "@/lib/auth/authorize";
import { TEMPLATE_INFO } from "@/lib/email/defaults";
import { EmailError } from "@/lib/services/email/email.service";
import type { EmailTemplateKey } from "@/types/email";

export function emailErrorResponse(err: unknown, fallback: string): NextResponse {
  if (err instanceof ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message ?? fallback }, { status: 400 });
  }

  if (err instanceof EmailError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  console.error("[EMAIL]", err);

  return NextResponse.json({ error: fallback }, { status: 500 });
}

/** Emailing a document needs permission to see that kind of document. */
export function authorizeTemplate(key: EmailTemplateKey): Promise<AuthorizeResult> {
  return authorize(TEMPLATE_INFO[key].permission);
}

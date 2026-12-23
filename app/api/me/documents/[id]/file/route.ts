// app/api/me/documents/[id]/file/route.ts
// GET: one of my own documents, to open in the browser or (?download=1) to save. Downloads are remembered
// for "Recent Downloads".

import { NextResponse } from "next/server";
import { z } from "zod";

import { withSelf } from "@/lib/auth/self";
import { EmployeeDocumentService } from "@/lib/services/hr/employee-document.service";

/** Safe to show inside the browser. Anything else is always saved instead. */
const OPENS_IN_BROWSER = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp", "text/plain"]);

const notFound = () => NextResponse.json({ error: "Document not found" }, { status: 404 });

export const GET = withSelf(async (req, context: { params: Promise<{ id: string }> }, self) => {
  try {
    const id = z.guid().safeParse((await context.params).id);
    if (!id.success) return notFound();

    const file = await EmployeeDocumentService.myFile(self, id.data);
    if (!file) return notFound();

    const stored = await fetch(file.file_path, { cache: "no-store" });
    if (!stored.ok || !stored.body) {
      return NextResponse.json({ error: "The file could not be fetched. Try again." }, { status: 502 });
    }

    const download = new URL(req.url).searchParams.get("download") === "1";
    if (download) await EmployeeDocumentService.logDownload(self, file.id);

    const type = file.mime_type ?? "application/octet-stream";
    const inline = !download && OPENS_IN_BROWSER.has(type);

    return new Response(stored.body, {
      headers: {
        "Content-Type": inline ? type : "application/octet-stream",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.file_name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[MY DOCUMENTS FILE]", err);
    return NextResponse.json({ error: "Could not open the document" }, { status: 500 });
  }
});

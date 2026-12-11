// app/api/setup/data-migration/prospects/route.ts
// Data Migration → Prospects (CRM). The page sends the whole file; it is saved in one transaction
// (all rows or none). Progress streams back as newline-delimited JSON. If the person cancels,
// the page drops the connection and everything saved so far is rolled back.

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { authOptions } from "@/lib/auth";
import { withPermission } from "@/lib/auth/authorize";
import {
  importProspectRows,
  PROSPECT_IMPORT_TARGETS,
} from "@/lib/services/data-migration/prospect-import.service";
import { MAX_CELL_LENGTH, type ImportStreamMessage } from "@/types/import";

export const dynamic = "force-dynamic";
/** Large files take a while; the transaction has to finish inside one request. */
export const maxDuration = 300;

const MAX_ROWS = 5000;

const BodySchema = z.object({
  target: z.enum(PROSPECT_IMPORT_TARGETS),
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().positive(),
        values: z.record(z.string(), z.string().max(MAX_CELL_LENGTH)),
      }),
    )
    .min(1)
    .max(MAX_ROWS),
});

/** Send progress at most this often, so big files don't flood the connection. */
const PROGRESS_EVERY_MS = 150;

export const POST = withPermission(
  "dm_crm.create",
  async (request, _context: unknown, auth) => {
    const parsed = BodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: `The file couldn't be read for importing. It must have 1 to ${MAX_ROWS.toLocaleString()} rows.`,
        },
        { status: 400 },
      );
    }

    const session = await getServerSession(authOptions);
    const { target, rows } = parsed.data;

    let cancelled = false;
    request.signal.addEventListener("abort", () => {
      cancelled = true;
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        // Run without holding up start(), so each progress line reaches the page as soon as it is sent.
        void run(controller);
      },
      cancel() {
        cancelled = true;
      },
    });

    async function run(
      controller: ReadableStreamDefaultController<Uint8Array>,
    ) {
      const send = (message: ImportStreamMessage) => {
        if (cancelled) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(message)}\n`));
        } catch {
          // The page has gone: treat it as cancelled so nothing is kept.
          cancelled = true;
        }
      };

      let lastSent = 0;
      try {
        const result = await importProspectRows(
          target,
          rows,
          {
            companyId: auth.companyId,
            userId: auth.userId,
            userName: session?.user?.name ?? "Data import",
          },
          {
            progress: (done) => {
              const now = Date.now();
              if (done === rows.length || now - lastSent >= PROGRESS_EVERY_MS) {
                lastSent = now;
                send({ type: "progress", done });
              }
            },
            saving: () => send({ type: "saving" }),
            isCancelled: () => cancelled,
          },
        );
        send({ type: "result", result });
      } catch (error) {
        console.error("Prospect import API error:", error);
        send({
          type: "error",
          message:
            "Something went wrong on our side, so nothing was saved. Please try again.",
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed because the page went away.
        }
      }
    }

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  },
);

// The master's data downloads. Master only, checked here on the server; each download is written to the activity log.
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auditLog, db } from "@/db";
import { currentUser } from "@/lib/auth/session";
import { buildDownload, isDownloadKind } from "@/lib/exports";

export const dynamic = "force-dynamic";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const me = await currentUser();
  if (
    !me ||
    me.role !== "master" ||
    me.status !== "active" ||
    me.mustChangePassword
  ) {
    return NextResponse.json(
      { error: "Only the master account can download data." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { kind } = await params;
  if (!isDownloadKind(kind))
    return NextResponse.json({ error: "Unknown download." }, { status: 404 });
  const { csv, rows } = await buildDownload(kind);
  await db
    .insert(auditLog)
    .values({
      id: randomUUID(),
      actorId: me.id,
      action: "data_download",
      details: `${kind}: ${rows} rows`,
    });
  const day = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/St_Vincent",
  });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="afta10-${kind}-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}

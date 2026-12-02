/**
 * GET /beheer/uren/export?month=YYYY-MM: monthly hours CSV for invoicing (B-SEC-8). Admin only; the
 * service (exportHoursCsv) audits every export. The page warns that the file holds personal data.
 */
import { NextResponse } from "next/server";
import { exportHoursCsv } from "@/server";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const actor = await getCurrentUser();
  if (!actor || actor.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new NextResponse("Bad request", { status: 400 });
  try {
    const { filename, content } = await exportHoursCsv(actor, month);
    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new NextResponse("Error", { status: 500 });
  }
}

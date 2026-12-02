/**
 * GET /beheer/accounts/[id]/export: admin downloads a user's data as JSON (B-DSR, e.g. before a deletion).
 * Admin only; the service audits every export. No caching, attachment download, id only in the URL.
 */
import { NextResponse } from "next/server";
import { exportUserData, isAppError } from "@/server";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor || actor.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await exportUserData(actor, id);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="next2care-gegevens-${id}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (isAppError(e) && e.code === "not_found") return new NextResponse("Not found", { status: 404 });
    return new NextResponse("Error", { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { toActionError } from "@/server/errors";
import { exportMyData } from "@/server/services/privacy";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** GET /api/me/export: "Mijn gegevens downloaden" (B-DSR-2). JSON attachment of the signed-in user's own data. */
export async function GET() {
  const actor = await getCurrentUser().catch(() => null);
  if (!actor) return NextResponse.json({ ok: false, messageKey: "errors.auth.required" }, { status: 401 });
  try {
    const data = await exportMyData(actor);
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="next2care-mijn-gegevens-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const err = toActionError(e);
    return NextResponse.json(err, { status: err.code === "forbidden" ? 403 : 500 });
  }
}

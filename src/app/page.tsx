import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/server/session";

export const dynamic = "force-dynamic";

/** Role-aware start: admin → /beheer, planner → /planner, zzp → /zzp, otherwise /login. */
export default async function Home() {
  const actor = await getCurrentUser().catch(() => null);
  redirect(actor ? homeFor(actor.role) : "/login");
}

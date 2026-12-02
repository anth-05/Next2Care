import type { InstitutionOption } from "@/components/admin/OpdrachtForm";
import type { Actor } from "@/server";
import { listInstitutions } from "@/server/services";

/** Active institutions with their active departments, for the opdracht form. */
export async function institutionOptions(actor: Actor): Promise<InstitutionOption[]> {
  const list = await listInstitutions(actor);
  return list.map((i) => ({
    id: i.id,
    name: i.name,
    maxRateCents: i.maxRateCents,
    departments: i.departments
      .filter((d) => d.active)
      .map((d) => ({ id: d.id, name: d.name, address: d.address, arrivalInfo: d.arrivalInfo, contactName: d.contactName, contactPhone: d.contactPhone })),
  }));
}

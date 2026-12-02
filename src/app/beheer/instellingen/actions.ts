"use server";

/** Admin Server Actions for instellingen and afdelingen. */
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/result";
import { addDepartment, createInstitution, deleteInstitution, setInstitutionActive, updateDepartment, updateInstitution } from "@/server/services";
import { adminAction, bool, cents, str } from "../_lib/action";

const instFields = (fd: FormData) => ({ name: str(fd, "name"), city: str(fd, "city"), maxRateCents: cents(fd, "maxRateCents") });
const deptFields = (fd: FormData) => ({
  name: str(fd, "name"),
  address: str(fd, "address"),
  arrivalInfo: str(fd, "arrivalInfo"),
  contactName: str(fd, "contactName"),
  contactPhone: str(fd, "contactPhone"),
});

export async function createInstitutionAction(_prev: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (actor, t) => {
    const deptName = str(fd, "departmentName");
    const inst = await createInstitution(actor, { ...instFields(fd), departments: deptName ? [{ name: deptName }] : [] });
    return { message: t("admin.inst.saved"), data: { id: inst.id } };
  });
}

export async function updateInstitutionAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await updateInstitution(actor, str(fd, "id"), instFields(fd));
    return { message: t("admin.inst.saved") };
  });
}

export async function setInstitutionActiveAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    const active = bool(fd, "active");
    await setInstitutionActive(actor, str(fd, "id"), active);
    return { message: t(active ? "admin.inst.restored" : "admin.inst.archived") };
  });
}

export async function deleteInstitutionAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  const res = await adminAction(async (actor) => {
    await deleteInstitution(actor, str(fd, "id"));
  });
  if (res.ok) redirect("/beheer/instellingen");
  return res;
}

export async function addDepartmentAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await addDepartment(actor, str(fd, "institutionId"), deptFields(fd));
    return { message: t("admin.inst.dept.saved") };
  });
}

export async function updateDepartmentAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    await updateDepartment(actor, str(fd, "institutionId"), str(fd, "departmentId"), deptFields(fd));
    return { message: t("admin.inst.dept.saved") };
  });
}

export async function setDepartmentActiveAction(_prev: unknown, fd: FormData): Promise<ActionResult> {
  return adminAction(async (actor, t) => {
    const active = bool(fd, "active");
    await updateDepartment(actor, str(fd, "institutionId"), str(fd, "departmentId"), { active });
    return { message: t(active ? "admin.inst.dept.restored" : "admin.inst.dept.archived") };
  });
}

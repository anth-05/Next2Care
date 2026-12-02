/**
 * Zorginstellingen and their departments.
 * Who may call: list/get → admin (all) or planner (own institution only); every write → admin.
 */
import { connectDb } from "@/lib/db";
import { Institution, Shift, User, type IInstitution } from "@/models";
import { assertInstitutionAccess, assertRole, type Actor } from "../actor";
import { audit } from "../audit";
import { now } from "../clock";
import { notFound, ruleError } from "../errors";
import { oid } from "../ids";
import { departmentInput, institutionInput, parse, type DepartmentInput, type InstitutionInput } from "../validation";

export interface DepartmentDTO {
  id: string;
  name: string;
  address: string;
  arrivalInfo: string;
  contactName: string;
  contactPhone: string;
  active: boolean;
  /** Address or arrival info missing (admin.inst.dept.incomplete). */
  incomplete: boolean;
}

export interface InstitutionDTO {
  id: string;
  name: string;
  city: string;
  maxRateCents: number | null;
  active: boolean;
  departments: DepartmentDTO[];
}

export function toInstitutionDTO(i: IInstitution): InstitutionDTO {
  return {
    id: String(i._id),
    name: i.name,
    city: i.city,
    maxRateCents: i.maxRateCents ?? null,
    active: i.active,
    departments: i.departments.map((d) => ({
      id: String(d._id),
      name: d.name,
      address: d.address,
      arrivalInfo: d.arrivalInfo,
      contactName: d.contactName,
      contactPhone: d.contactPhone,
      active: d.active,
      incomplete: !d.address || !d.arrivalInfo,
    })),
  };
}

async function load(id: string): Promise<IInstitution> {
  await connectDb();
  const i = await Institution.findById(oid(id)).lean<IInstitution>();
  if (!i) throw notFound();
  return i;
}

/** Admin: all institutions (active first). Planner: only their own. */
export async function listInstitutions(actor: Actor, opts: { includeInactive?: boolean } = {}): Promise<InstitutionDTO[]> {
  assertRole(actor, "admin", "planner");
  await connectDb();
  if (actor.role === "planner") return [toInstitutionDTO(await load(actor.institutionId!))];
  const filter = opts.includeInactive ? {} : { active: true };
  const list = await Institution.find(filter).sort({ active: -1, name: 1 }).lean<IInstitution[]>();
  return list.map(toInstitutionDTO);
}

/** Institution names for filters (zzp sees names of institutions with open opdrachten only via shifts). */
export async function getInstitution(actor: Actor, id: string): Promise<InstitutionDTO & { planners: { id: string; name: string; email: string; active: boolean }[] }> {
  assertInstitutionAccess(actor, id);
  const i = await load(id);
  const planners =
    actor.role === "admin"
      ? (await User.find({ role: "planner", institution: i._id }, { name: 1, email: 1, active: 1 }).sort({ name: 1 }).lean()).map((u) => ({ id: String(u._id), name: u.name, email: u.email, active: u.active }))
      : [];
  return { ...toInstitutionDTO(i), planners };
}

export async function createInstitution(actor: Actor, input: InstitutionInput & { departments?: DepartmentInput[] }): Promise<InstitutionDTO> {
  assertRole(actor, "admin");
  const data = parse(institutionInput, input);
  const depts = (input.departments ?? []).map((d) => parse(departmentInput, d));
  await connectDb();
  const doc = await Institution.create({ ...data, maxRateCents: data.maxRateCents ?? null, departments: depts });
  await audit(actor, { action: "institution.created", entity: "institution", entityId: doc._id, after: { ...data, departments: depts.map((d) => d.name) } });
  return toInstitutionDTO(doc.toObject() as IInstitution);
}

export async function updateInstitution(actor: Actor, id: string, input: Partial<InstitutionInput>): Promise<InstitutionDTO> {
  assertRole(actor, "admin");
  const data = parse(institutionInput.partial(), input);
  const before = await load(id);
  const updated = await Institution.findByIdAndUpdate(before._id, { $set: data }, { new: true }).lean<IInstitution>();
  await audit(actor, { action: "institution.updated", entity: "institution", entityId: before._id, before: { name: before.name, city: before.city, maxRateCents: before.maxRateCents }, after: { name: updated!.name, city: updated!.city, maxRateCents: updated!.maxRateCents } });
  return toInstitutionDTO(updated!);
}

/** Archive (or restore) an institution. Archived institutions cannot get new opdrachten. */
export async function setInstitutionActive(actor: Actor, id: string, active: boolean): Promise<InstitutionDTO> {
  assertRole(actor, "admin");
  const before = await load(id);
  const updated = await Institution.findByIdAndUpdate(before._id, { $set: { active } }, { new: true }).lean<IInstitution>();
  await audit(actor, { action: active ? "institution.restored" : "institution.archived", entity: "institution", entityId: before._id, before: { active: before.active }, after: { active } });
  return toInstitutionDTO(updated!);
}

/** Delete an institution that never had opdrachten or planners; otherwise archive it instead. */
export async function deleteInstitution(actor: Actor, id: string): Promise<void> {
  assertRole(actor, "admin");
  const i = await load(id);
  const [shifts, planners] = await Promise.all([Shift.countDocuments({ institution: i._id }), User.countDocuments({ institution: i._id })]);
  if (shifts || planners) throw ruleError("errors.institution.inUse");
  await Institution.deleteOne({ _id: i._id });
  await audit(actor, { action: "institution.deleted", entity: "institution", entityId: i._id, before: { name: i.name } });
}

export async function addDepartment(actor: Actor, institutionId: string, input: DepartmentInput): Promise<InstitutionDTO> {
  assertRole(actor, "admin");
  const d = parse(departmentInput, input);
  const i = await load(institutionId);
  const updated = await Institution.findByIdAndUpdate(i._id, { $push: { departments: { ...d, active: true } } }, { new: true }).lean<IInstitution>();
  await audit(actor, { action: "department.created", entity: "institution", entityId: i._id, after: { department: d.name } });
  return toInstitutionDTO(updated!);
}

/** Edit a department. Renaming also updates the name on future opdrachten. */
export async function updateDepartment(actor: Actor, institutionId: string, departmentId: string, input: Partial<DepartmentInput> & { active?: boolean }): Promise<InstitutionDTO> {
  assertRole(actor, "admin");
  const d = parse(departmentInput.partial(), input);
  const i = await load(institutionId);
  const dept = i.departments.find((x) => String(x._id) === departmentId);
  if (!dept) throw notFound();
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) if (v !== undefined) set[`departments.$.${k}`] = v;
  if (typeof input.active === "boolean") set["departments.$.active"] = input.active;
  const updated = await Institution.findOneAndUpdate({ _id: i._id, "departments._id": dept._id }, { $set: set }, { new: true }).lean<IInstitution>();
  if (d.name && d.name !== dept.name) {
    await Shift.updateMany({ institution: i._id, department: dept._id, date: { $gte: new Date(now()).toISOString().slice(0, 10) } }, { $set: { departmentName: d.name } });
  }
  const pick = (x: Record<string, unknown>) => ({ name: x.name, address: x.address, arrivalInfo: x.arrivalInfo, contactName: x.contactName, contactPhone: x.contactPhone, active: x.active });
  const after = updated!.departments.find((x) => String(x._id) === departmentId)!;
  await audit(actor, { action: "department.updated", entity: "institution", entityId: i._id, before: pick(dept as unknown as Record<string, unknown>), after: pick(after as unknown as Record<string, unknown>) });
  return toInstitutionDTO(updated!);
}

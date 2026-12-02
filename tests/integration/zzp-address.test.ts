import { describe, expect, it } from "vitest";
import { signUp } from "@/server/services/placements";
import { createShifts, getShift, listMyOpdrachten, listOpenForZzp } from "@/server/services/shifts";
import { createInstitution, createPlanner, createZzp, HAS_DB, inDays, useTestDb } from "./helpers";

/**
 * ShiftDTO.address (zzp screens, ui-spec 3.3 / D7): the department address is visible to a matching
 * zzp'er before sign-up (strip shows address + "Route"), while arrival info and contact stay hidden
 * until the opdracht is offered to or placed with them.
 */
describe.skipIf(!HAS_DB)("zzp: department address on open opdrachten", () => {
  useTestDb("zzp_address");

  it("open list and detail carry the address but not the arrival details", async () => {
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const zzp = await createZzp(["vig"]);
    const other = await createZzp(["helpende"]);
    const { shifts } = await createShifts(planner, {
      institutionId: inst.id,
      departmentId: inst.deptId,
      date: inDays(3),
      start: "07:00",
      end: "15:00",
      breakMin: 30,
      function: "vig",
      rateCents: 4500,
    });
    const id = shifts[0].id;

    const open = await listOpenForZzp(zzp);
    const item = open.find((s) => s.id === id)!;
    expect(item.address).toBe("Teststraat 1");
    expect(item.departmentInfo).toBeNull();
    expect((await getShift(zzp, id)).address).toBe("Teststraat 1");

    // A zzp'er whose functions do not match still cannot see it at all.
    expect((await listOpenForZzp(other)).some((s) => s.id === id)).toBe(false);

    // After signing up: still address only, no contact details.
    await signUp(zzp, id);
    const mine = (await listMyOpdrachten(zzp)).find((s) => s.id === id)!;
    expect(mine.address).toBe("Teststraat 1");
    expect(mine.departmentInfo).toBeNull();
    expect(mine.mySignup?.status).toBe("pending");
  });
});

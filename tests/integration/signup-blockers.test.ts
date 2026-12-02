import { describe, expect, it } from "vitest";
import { confirmPlacement, listSignupBlockers, signUp } from "@/server/services/placements";
import { createShifts } from "@/server/services/shifts";
import { setAvailability } from "@/server/services/zzp";
import { createAdmin, createInstitution, createPlanner, createZzp, expectAppError, HAS_DB, inDays, useTestDb, validBig } from "./helpers";

describe.skipIf(!HAS_DB)("listSignupBlockers (admin sign-up review, ui-spec 3.5)", () => {
  useTestDb("signupblockers");

  it("returns the reason confirmPlacement would refuse, and null when it can be confirmed", async () => {
    const admin = await createAdmin();
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    const mk = async (fn: "vig" | "verpleegkundige", start = "07:00", end = "15:00") =>
      (await createShifts(planner, { institutionId: inst.id, departmentId: inst.deptId, date: inDays(3), start, end, breakMin: 30, function: fn })).shifts[0];

    const vpk = await mk("verpleegkundige");
    const noBig = await createZzp(["verpleegkundige"]);
    const withBig = await createZzp(["verpleegkundige"], validBig());
    await signUp(noBig, vpk.id);
    await signUp(withBig, vpk.id);

    const vig = await mk("vig", "08:00", "12:00");
    const away = await createZzp(["vig"]);
    await signUp(away, vig.id);
    await setAvailability(away, { date: inDays(3), unavailable: true });

    const res = await listSignupBlockers(admin, [vpk.id, vig.id]);
    expect(res[vpk.id][noBig.profileId]).toBe("big");
    expect(res[vpk.id][withBig.profileId]).toBeNull();
    expect(res[vig.id][away.profileId]).toBe("unavailable");
    await expectAppError(confirmPlacement(admin, vpk.id, noBig.profileId), "rule");

    // overlap: withBig placed on vpk, then signs up for an overlapping vig opdracht
    await confirmPlacement(admin, vpk.id, withBig.profileId);
    const both = await createZzp(["vig", "verpleegkundige"], validBig());
    await signUp(both, vig.id);
    const other = await mk("verpleegkundige", "09:00", "13:00");
    await signUp(both, other.id);
    await confirmPlacement(admin, other.id, both.profileId);
    expect((await listSignupBlockers(admin, [vig.id]))[vig.id][both.profileId]).toBe("overlap");
  });

  it("is admin only", async () => {
    const inst = await createInstitution();
    const planner = await createPlanner(inst.id);
    await expectAppError(listSignupBlockers(planner, []), "forbidden");
  });
});

/**
 * The service API for screens. Every function takes the signed-in Actor first and enforces role +
 * ownership itself (B-SEC-2); screens never import from src/models. See docs/ARCHITECTURE.md.
 */
export * from "./institutions";
export * from "./users";
export * from "./zzp";
export * from "./shifts";
export * from "./placements";
export * from "./hours";
export * from "./dashboard";
export * from "./notifications";
export * from "./auditLog";
export * from "./privacy";
export * from "./settings";
export { maybeRunRetention, runRetention, type RetentionReport } from "./retention";
export type { ShiftDTO, SignupDTO, ZzpRef, BigState, DepartmentInfoDTO } from "./shiftView";

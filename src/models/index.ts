/*
 * Data model (decisions.md D3). Only src/server/** may import from here; UI code goes through the services.
 * Money is integer cents, dates "YYYY-MM-DD" (Europe/Amsterdam), times "HH:MM".
 */
export { User, type IUser } from "./user";
export { Session, Token, LoginAttempt, TOKEN_TYPES, type ISession, type IToken, type ILoginAttempt, type TokenType } from "./auth";
export { Institution, type IInstitution, type IDepartment } from "./institution";
export { ZzpProfile, type IZzpProfile, type IChecks } from "./zzpProfile";
export { Shift, type IShift, type ISignup, type IOffer, type IPlacement, type IHours, type ICancel } from "./shift";
export { Notification, type INotification } from "./notification";
export { AuditLog, type IAuditLog } from "./auditLog";
export { Setting, type ISetting } from "./setting";
export type { Id } from "./_util";

import { User } from "./user";
import { Session, Token, LoginAttempt } from "./auth";
import { Institution } from "./institution";
import { ZzpProfile } from "./zzpProfile";
import { Shift } from "./shift";
import { Notification } from "./notification";
import { AuditLog } from "./auditLog";
import { Setting } from "./setting";

export const ALL_MODELS = [User, Session, Token, LoginAttempt, Institution, ZzpProfile, Shift, Notification, AuditLog, Setting];

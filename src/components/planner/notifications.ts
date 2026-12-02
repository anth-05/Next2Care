/**
 * Renders a notification (`notify.<type>` + params) in the reader's language and picks its deep link per role.
 * Shared by /meldingen and the header bell. Pure: no DB.
 */
import type { Locale, NotificationType, Role } from "@/lib/constants";
import type { Translator } from "@/i18n";
import type { NotificationDTO } from "@/server/services";
import { dayShort } from "./format";
import type { IconName } from "./icons";

export function notificationText(t: Translator, locale: Locale, n: Pick<NotificationDTO, "type" | "params">): string {
  const p = n.params ?? {};
  const params: Record<string, string> = { ...p };
  if (p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) params.date = dayShort(p.date, locale);
  if (p.function) params.function = t(`function.${p.function}`);
  if (p.reason) params.reason = n.type === "notPlaced" ? t(`admin.signups.decline.reason.${p.reason}`) : t(`cancel.reason.${p.reason}`);
  if (n.type === "inactivity" && !params.days) params.days = "30";
  return t(`notify.${n.type}`, params);
}

/** Icon by shape family (ui-spec 2.2). */
export function notificationIcon(type: NotificationType): IconName {
  switch (type) {
    case "cancelled":
    case "unplaced":
    case "notPlaced":
      return "circleSlash";
    case "urgent":
      return "triangleAlert";
    case "signup":
    case "signupWithdrawn":
      return "circleDashed";
    case "offer":
    case "offerAccepted":
    case "offerDeclined":
    case "offerExpired":
    case "offerWithdrawn":
      return "circleArrowRight";
    case "placed":
    case "placedPlanner":
      return "circleCheck";
    case "hoursSubmitted":
    case "hoursReminder":
      return "fileClock";
    case "hoursApproved":
      return "fileCheck";
    case "hoursReturned":
      return "undo";
    case "invoiced":
      return "receipt";
    case "paid":
      return "banknote";
    case "changed":
      return "pencil";
    case "deletionRequest":
    case "inactivity":
      return "user";
    default:
      return "circle";
  }
}

/** Where a notification leads for this role. Only ids, never personal data in URLs (B-SEC-9). */
export function notificationHref(role: Role, n: Pick<NotificationDTO, "type" | "shiftId">): string {
  const id = n.shiftId;
  if (role === "planner") {
    if (n.type === "hoursSubmitted") return "/planner/uren";
    return id ? `/planner/opdrachten/${id}` : "/planner";
  }
  if (role === "admin") {
    if (n.type === "deletionRequest") return "/beheer/verwijderverzoeken";
    if (n.type === "signup") return id ? `/beheer/opdrachten/${id}` : "/beheer/aanmeldingen";
    return id ? `/beheer/opdrachten/${id}` : "/beheer";
  }
  // zzp: opdracht-related meldingen open the opdracht itself; money and hours go to /zzp/uren.
  switch (n.type) {
    case "newOpdracht":
    case "urgent":
      return id ? `/zzp/opdrachten/${id}` : "/zzp/open";
    case "hoursApproved":
    case "hoursReturned":
    case "hoursReminder":
    case "invoiced":
    case "paid":
      return "/zzp/uren";
    case "inactivity":
      return "/zzp/profiel";
    default:
      return id ? `/zzp/opdrachten/${id}` : "/zzp";
  }
}

import type { DisplayStatus } from "@/lib/constants";
import { Pill } from "@/components/ui";
import { Icon, type IconName } from "./icons";

/** Shape families (ui-spec 2.2): circles = life of the opdracht, documents = hours, money = payment. */
export const STATUS_ICON: Record<DisplayStatus | "urgent", IconName> = {
  open: "circle",
  urgent: "triangleAlert",
  aangemeld: "circleDashed",
  aangeboden: "circleArrowRight",
  geplaatst: "circleCheck",
  urenIngediend: "fileClock",
  urenAkkoord: "fileCheck",
  teruggestuurd: "undo",
  gefactureerd: "receipt",
  betaald: "banknote",
  geannuleerd: "circleSlash",
};

/** Status pill with icon + label + colour, never colour alone. */
export function StatusPill({ status, label }: { status: DisplayStatus | "urgent"; label: string }) {
  return <Pill status={status} label={label} icon={<Icon name={STATUS_ICON[status]} size={14} />} />;
}

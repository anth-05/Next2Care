import type { ReactNode } from "react";
import { Pill } from "@/components/ui";
import type { DisplayStatus } from "@/lib/constants";
import { Icon, STATUS_ICON, type IconName } from "./Icon";

/** Status pill with the shape icon (ui-spec 2.2: label + colour + shape). */
export function StatusPill({ status, label }: { status: DisplayStatus | "urgent"; label: string }) {
  return <Pill status={status} label={label} icon={<Icon name={STATUS_ICON[status]} size={14} />} />;
}

/** Qualification chip (ui-spec 3.5): sunk background, icon + text; `problem` = danger chip with circle-alert. */
export function Chip({ icon, problem, children }: { icon?: IconName; problem?: boolean; children: ReactNode }) {
  return (
    <span className={problem ? "adm-chip adm-chip--problem" : "adm-chip"}>
      <Icon name={problem ? "circle-alert" : (icon ?? "check")} size={14} />
      <span>{children}</span>
    </span>
  );
}

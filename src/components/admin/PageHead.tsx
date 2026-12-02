import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** Page head: optional back link (parent's name), eyebrow, the one page title, lead and actions on the right. */
export function PageHead({
  title,
  eyebrow,
  lead,
  actions,
  back,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="adm-head">
      {back ? (
        <Link href={back.href} className="adm-back">
          <Icon name="chevron-left" size={16} />
          {back.label}
        </Link>
      ) : null}
      <div className="adm-head__row">
        <div className="adm-head__text">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {lead ? <p className="adm-lead">{lead}</p> : null}
        </div>
        {actions ? <div className="adm-head__actions">{actions}</div> : null}
      </div>
    </header>
  );
}

/** Section with a heading (h2) and optional right-side action. */
export function Section({ id, title, action, children, className }: { id?: string; title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section className={["adm-section", className].filter(Boolean).join(" ")} id={id} aria-labelledby={hid}>
      <div className="adm-section__head">
        <h2 id={hid}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

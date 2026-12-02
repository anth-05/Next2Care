import type { HTMLAttributes, ReactNode } from "react";

/** Panel with border, no shadow (ui-spec 2.4). */
export function Card({ title, children, className, ...rest }: { title?: ReactNode; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={["card", className].filter(Boolean).join(" ")} {...rest}>
      {title ? <h2 className="card__title">{title}</h2> : null}
      {children}
    </section>
  );
}

/** Empty state: what is missing + what to do next (no illustrations). */
export function EmptyState({ title, body, action }: { title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {body ? <p className="empty__body">{body}</p> : null}
      {action}
    </div>
  );
}

export function Alert({ kind = "info", children, role }: { kind?: "info" | "error" | "concept"; children: ReactNode; role?: "alert" | "status" }) {
  return (
    <div className={`alert alert--${kind}`} role={role}>
      {children}
    </div>
  );
}

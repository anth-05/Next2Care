import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  block?: boolean;
  /** Shows a spinner + `pendingLabel` and disables the button (double-submit safe). */
  pending?: boolean;
  pendingLabel?: string;
  children: ReactNode;
}

/** Pill button, 44px tall by default. Use `pending` for form submits (see SubmitButton). */
export function Button({ variant = "primary", size = "md", block, pending, pendingLabel, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  const cls = ["btn", `btn--${variant}`, size === "sm" && "btn--sm", block && "btn--block", className].filter(Boolean).join(" ");
  return (
    <button type={type} className={cls} disabled={disabled || pending} aria-busy={pending || undefined} {...rest}>
      {pending ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <span>{pendingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

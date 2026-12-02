"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { FieldShell } from "./Field";

/** Password field with a "Wachtwoord tonen" toggle (button with aria-pressed). */
export function PasswordInput({
  id,
  label,
  hint,
  error,
  showLabel,
  hideLabel,
  ...input
}: { id: string; label: ReactNode; hint?: ReactNode; error?: string | null; showLabel: string; hideLabel: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      {(describedBy, invalid) => (
        <div className="password-wrap">
          <input id={id} name={input.name ?? id} type={visible ? "text" : "password"} className="input" aria-describedby={describedBy} aria-invalid={invalid || undefined} {...input} />
          <button type="button" className="password-toggle" aria-pressed={visible} aria-controls={id} onClick={() => setVisible((v) => !v)}>
            {visible ? hideLabel : showLabel}
          </button>
        </div>
      )}
    </FieldShell>
  );
}

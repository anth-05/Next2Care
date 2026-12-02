import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

interface FieldShellProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  /** Text shown after the label, e.g. "(optioneel)". Mark optional fields, never required ones. */
  optionalLabel?: string;
  children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
}

/** Label + control + hint + error, wired with aria-describedby and aria-invalid (B-A11Y-3). */
export function FieldShell({ id, label, hint, error, optionalLabel, children }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {optionalLabel ? <span className="field__optional"> {optionalLabel}</span> : null}
      </label>
      {children(describedBy, Boolean(error))}
      {hint ? (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field__error" id={errorId}>
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

type Common = { id: string; label: ReactNode; hint?: ReactNode; error?: string | null; optionalLabel?: string };

export function Field({ id, label, hint, error, optionalLabel, className, ...input }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      {(describedBy, invalid) => (
        <input id={id} name={input.name ?? id} className={["input", className].filter(Boolean).join(" ")} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...input} />
      )}
    </FieldShell>
  );
}

export function TextArea({ id, label, hint, error, optionalLabel, className, ...input }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      {(describedBy, invalid) => (
        <textarea id={id} name={input.name ?? id} className={["textarea", className].filter(Boolean).join(" ")} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...input} />
      )}
    </FieldShell>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function Select({ id, label, hint, error, optionalLabel, options, placeholder, className, ...select }: Common & SelectHTMLAttributes<HTMLSelectElement> & { options: SelectOption[]; placeholder?: string }) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel}>
      {(describedBy, invalid) => (
        <select id={id} name={select.name ?? id} className={["select", className].filter(Boolean).join(" ")} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...select}>
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

/** Checkbox with the label as the click target (44px row). */
export function Checkbox({ id, label, error, ...input }: { id: string; label: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="field">
      <label className="check" htmlFor={id}>
        <input type="checkbox" id={id} name={input.name ?? id} aria-describedby={errorId} aria-invalid={error ? true : undefined} {...input} />
        <span>{label}</span>
      </label>
      {error ? (
        <p className="field__error" id={errorId}>
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Error summary at the top of a form (role="alert"), links to the fields. */
export function FormErrorSummary({ title, errors }: { title: string; errors: { fieldId: string; message: string }[] }) {
  if (!errors.length) return null;
  return (
    <div className="form-summary" role="alert" tabIndex={-1}>
      <strong>{title}</strong>
      <ul>
        {errors.map((e) => (
          <li key={e.fieldId}>
            <a href={`#${e.fieldId}`}>{e.message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

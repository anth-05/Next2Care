"use client";

/**
 * Client helpers for admin forms: toast on success, error box (role="alert", focus on submit),
 * one-click action buttons and confirm dialogs built in-page (no window.confirm).
 */
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Dialog, SubmitButton, useToast, type ButtonVariant } from "@/components/ui";
import type { ActionResult, FormAction } from "./result";

/** Show the success message as a toast once per result; call onSuccess. */
export function useResultEffect<T>(state: ActionResult<T> | null, onSuccess?: (s: Extract<ActionResult<T>, { ok: true }>) => void) {
  const toast = useToast();
  const seen = useRef<number>(0);
  const cb = useRef(onSuccess);
  cb.current = onSuccess;
  useEffect(() => {
    if (!state || state.at === seen.current) return;
    seen.current = state.at;
    if (state.ok) {
      if (state.message) toast.show(state.message);
      cb.current?.(state);
    }
  }, [state, toast]);
}

/** Error text for one field (service field name), or null. */
export function fieldError<T>(state: ActionResult<T> | null, ...names: string[]): string | null {
  if (!state || state.ok) return null;
  for (const n of names) if (state.fields[n]) return state.fields[n];
  return null;
}

/**
 * Error summary at the top of a form: the message plus links to the fields (B-A11Y-3).
 * Gets focus after a failed submit. `fieldIds` maps a service field name to the input id.
 */
export function ErrorBox<T>({ state, fieldIds = {}, retry }: { state: ActionResult<T> | null; fieldIds?: Record<string, string>; retry?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const at = state && !state.ok ? state.at : 0;
  useEffect(() => {
    if (at) ref.current?.focus();
  }, [at]);
  if (!state || state.ok) return null;
  const items = Object.entries(state.fields).filter(([k]) => fieldIds[k]);
  return (
    <div ref={ref} className="adm-error" role="alert" tabIndex={-1}>
      <p className="adm-error__msg">{state.message}</p>
      {items.length ? (
        <ul>
          {items.map(([k, msg]) => (
            <li key={k}>
              <a href={`#${fieldIds[k]}`}>{msg}</a>
            </li>
          ))}
        </ul>
      ) : null}
      {retry}
    </div>
  );
}

/** Hidden inputs from a plain object. */
export function Hidden({ values }: { values: Record<string, string | number | null | undefined> }) {
  return (
    <>
      {Object.entries(values).map(([k, v]) => (v === null || v === undefined ? null : <input key={k} type="hidden" name={k} value={String(v)} />))}
    </>
  );
}

/**
 * One-click action (e.g. "Akkoord", "Aanbod intrekken", "Heractiveren"): a tiny form with hidden values.
 * Pending state disables the button (double-submit safe); errors show inline under the button.
 */
export function ActionButton<T>({
  action,
  values,
  label,
  pendingLabel,
  variant = "secondary",
  size = "sm",
  block,
  describedBy,
  disabled,
}: {
  action: FormAction<T>;
  values: Record<string, string | number | null | undefined>;
  label: ReactNode;
  pendingLabel: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  block?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state);
  return (
    <form action={formAction} className="adm-inline-form">
      <Hidden values={values} />
      <SubmitButton variant={variant} size={size} block={block} pendingLabel={pendingLabel} aria-describedby={describedBy} disabled={disabled}>
        {label}
      </SubmitButton>
      {state && !state.ok ? (
        <p className="adm-inline-error" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/**
 * Button that opens a confirm dialog (title = the question, body = the consequence, destructive verb
 * button, "Terug" with default focus). Extra form fields (e.g. reason radios) go in `children`.
 */
export function ConfirmButton<T>({
  action,
  values,
  trigger,
  triggerVariant = "secondary",
  triggerSize = "sm",
  title,
  body,
  confirmLabel,
  confirmVariant = "danger",
  backLabel,
  pendingLabel,
  children,
  onDone,
  block,
}: {
  action: FormAction<T>;
  values: Record<string, string | number | null | undefined>;
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: "sm" | "md";
  title: ReactNode;
  body?: ReactNode;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  backLabel: string;
  pendingLabel: string;
  children?: ReactNode;
  onDone?: (s: Extract<ActionResult<T>, { ok: true }>) => void;
  block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, null);
  useResultEffect(state, (s) => {
    setOpen(false);
    onDone?.(s);
  });
  return (
    <>
      <Button variant={triggerVariant} size={triggerSize} block={block} onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <form action={formAction} className="adm-dialog-form">
          <Hidden values={values} />
          {body ? <div className="adm-dialog-body">{body}</div> : null}
          {children}
          <ErrorBox state={state} />
          <div className="dialog__actions">
            <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus>
              {backLabel}
            </Button>
            <SubmitButton variant={confirmVariant} pendingLabel={pendingLabel}>
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** Radio group with a legend (fixed reasons, no free text: B-SEC-10). */
export function RadioGroup({
  name,
  legend,
  options,
  error,
  defaultValue,
}: {
  name: string;
  legend: string;
  options: { value: string; label: string }[];
  error?: string | null;
  defaultValue?: string;
}) {
  const errId = `${name}-radio-error`;
  return (
    <fieldset className="adm-radios" aria-describedby={error ? errId : undefined}>
      <legend className="field__label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="check">
          <input type="radio" name={name} value={o.value} required defaultChecked={o.value === defaultValue} />
          <span>{o.label}</span>
        </label>
      ))}
      {error ? (
        <p className="field__error" id={errId}>
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}

"use client";

import { useActionState, type ReactNode } from "react";
import { setPasswordAction, type FormState } from "@/app/actions/auth";
import { Checkbox, PasswordInput, SubmitButton } from "@/components/ui";

export interface SetPasswordLabels {
  password: string;
  passwordHint: string;
  passwordRepeat: string;
  show: string;
  hide: string;
  submit: string;
  pending: string;
  messages: Record<string, string>;
}

/** Invite (with terms checkbox) and reset (without) password form. */
export function SetPasswordForm({ type, token, labels, termsLabel, before }: { type: "invite" | "reset"; token: string; labels: SetPasswordLabels; termsLabel?: ReactNode; before?: ReactNode }) {
  const bound = setPasswordAction.bind(null, type, token);
  const [state, action] = useActionState<FormState, FormData>(bound, null);
  const err = state && !state.ok ? state : null;
  const msg = (key?: string) => (key ? (labels.messages[key] ?? labels.messages["errors.internal"]) : null);
  const fieldError = (name: string) => msg(err?.fields?.[name]);
  return (
    <form action={action} noValidate className="stack">
      {err && (!err.fields || err.code !== "validation") ? (
        <div className="alert alert--error" role="alert">
          {msg(err.messageKey)}
        </div>
      ) : null}
      <PasswordInput id="password" name="password" autoComplete="new-password" label={labels.password} hint={labels.passwordHint} showLabel={labels.show} hideLabel={labels.hide} required minLength={10} error={fieldError("password")} />
      <PasswordInput id="passwordRepeat" name="passwordRepeat" autoComplete="new-password" label={labels.passwordRepeat} showLabel={labels.show} hideLabel={labels.hide} required error={fieldError("passwordRepeat")} />
      {before}
      {type === "invite" ? <Checkbox id="acceptTerms" name="acceptTerms" label={termsLabel} error={fieldError("acceptTerms")} /> : null}
      <SubmitButton block pendingLabel={labels.pending}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { loginAction, type FormState } from "@/app/actions/auth";
import { Field, PasswordInput, SubmitButton } from "@/components/ui";

export interface LoginLabels {
  email: string;
  password: string;
  show: string;
  hide: string;
  submit: string;
  pending: string;
  /** Translated messages for error keys the action can return. */
  messages: Record<string, string>;
}

export function LoginForm({ labels }: { labels: LoginLabels }) {
  const [state, action] = useActionState<FormState, FormData>(loginAction, null);
  const err = state && !state.ok ? state : null;
  const msg = (key?: string) => (key ? (labels.messages[key] ?? labels.messages["errors.internal"]) : null);
  return (
    <form action={action} noValidate className="stack">
      {err && !err.fields ? (
        <div className="alert alert--error" role="alert">
          {msg(err.messageKey)}
        </div>
      ) : null}
      <Field id="email" name="email" type="email" autoComplete="username" inputMode="email" label={labels.email} required error={msg(err?.fields?.email)} />
      <PasswordInput id="password" name="password" autoComplete="current-password" label={labels.password} showLabel={labels.show} hideLabel={labels.hide} required error={msg(err?.fields?.password)} />
      <SubmitButton block pendingLabel={labels.pending}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}

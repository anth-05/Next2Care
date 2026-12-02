"use client";

import { useActionState, type ReactNode } from "react";
import { acceptTermsAction, type FormState } from "@/app/actions/auth";
import { Checkbox, SubmitButton } from "@/components/ui";

export function TermsForm({ label, submit, pending, messages }: { label: ReactNode; submit: string; pending: string; messages: Record<string, string> }) {
  const [state, action] = useActionState<FormState, FormData>(acceptTermsAction, null);
  const err = state && !state.ok ? state : null;
  const key = err?.fields?.acceptTerms ?? err?.messageKey;
  return (
    <form action={action} noValidate className="stack">
      <Checkbox id="acceptTerms" name="acceptTerms" label={label} error={key ? (messages[key] ?? messages["errors.internal"]) : null} />
      <SubmitButton pendingLabel={pending}>{submit}</SubmitButton>
    </form>
  );
}

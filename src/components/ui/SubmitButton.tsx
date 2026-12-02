"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "./Button";

/** Submit button that shows "Bezig…" and disables itself while the form's Server Action runs. */
export function SubmitButton({ pendingLabel, ...props }: Omit<ButtonProps, "type" | "pending">) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" pending={pending} pendingLabel={pendingLabel} />;
}

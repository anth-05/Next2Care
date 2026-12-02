"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/ui";
import type { ActionError } from "@/server/errors";
import { useT } from "./i18n";

type Result = ({ ok: true } & object) | ActionError;

/**
 * Runs a Server Action from a client component: on success a toast (completed actions only) and a
 * refresh; on failure the error stays next to the control (errors are never toasts, ui-spec 3.7).
 */
export function useRunner() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [error, setError] = useState<ActionError | null>(null);

  const run = useCallback(
    async <R extends Result>(fn: () => Promise<R>, opts: { success?: string; undo?: { label: string; run: () => Promise<Result> } } = {}): Promise<R | null> => {
      setError(null);
      let res: R;
      try {
        res = await fn();
      } catch {
        const err: ActionError = { ok: false, code: "internal", messageKey: "error.network" };
        setError(err);
        return null;
      }
      if (!res.ok) {
        setError(res as ActionError);
        router.refresh();
        return res;
      }
      if (opts.success) {
        const undo = opts.undo;
        toast.show(
          opts.success,
          undo
            ? {
                label: undo.label,
                onClick: () => {
                  void undo.run().then(() => router.refresh());
                },
              }
            : undefined,
        );
      }
      router.refresh();
      return res;
    },
    [router, toast],
  );

  const [pending, startTransition] = useTransition();
  /**
   * onSubmit handler for forms with inputs: unlike a form `action`, it does not reset the fields, so a
   * refused submit keeps what the person typed. Use `pending` on the submit Button.
   */
  const submit = useCallback(
    (fn: (fd: FormData) => Promise<unknown>) => (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (pending) return;
      const fd = new FormData(e.currentTarget);
      startTransition(async () => {
        await fn(fd);
      });
    },
    [pending],
  );

  const message = error ? t(error.messageKey, error.params) : null;
  /** Field-level message for `field` (from ActionError.fields), translated. */
  const fieldError = (field: string): string | null => {
    const key = error?.fields?.[field];
    return key ? t(key, error?.params) : null;
  };
  return { run, submit, pending, error, message, fieldError, clear: () => setError(null) };
}

/**
 * Result of an admin Server Action. Texts are already translated on the server (the action knows the
 * locale), so client components can show them without loading dictionaries.
 * `at` makes every result unique so effects (toast, focus) fire once per submit.
 */
export type ActionResult<T = undefined> =
  | { ok: true; at: number; message?: string; data?: T }
  | { ok: false; at: number; message: string; code: string; fields: Record<string, string> };

export type FormAction<T = undefined> = (prev: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T>>;

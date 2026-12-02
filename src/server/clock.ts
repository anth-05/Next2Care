/**
 * Single source of "now" for the server. Tests can freeze time with setClock().
 */
let override: (() => Date) | null = null;

export function now(): Date {
  return override ? override() : new Date();
}

/** Test helper: pass a Date (frozen) or null (real time). */
export function setClock(date: Date | null): void {
  override = date ? () => new Date(date.getTime()) : null;
}

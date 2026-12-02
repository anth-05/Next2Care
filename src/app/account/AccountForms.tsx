"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button, Checkbox, Dialog, PasswordInput, SubmitButton, useToast } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";
import {
  changePasswordAction,
  logoutEverywhereAction,
  requestDeletionAction,
  setLanguageAction,
  setNotifyAction,
  withdrawDeletionAction,
} from "./actions";

function useT(locale: Locale) {
  return useMemo(() => translator(locale), [locale]);
}

function ErrorLine({ id, text }: { id: string; text: string | null }) {
  if (!text) return null;
  return (
    <p className="field__error" id={id} role="alert">
      <span aria-hidden="true">!</span>
      <span>{text}</span>
    </p>
  );
}

/** Change password (current + new). Errors per field via aria-describedby. */
export function PasswordForm({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  async function submit(fd: FormData) {
    const res = await changePasswordAction(fd);
    if (!res.ok) {
      const f: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.fields ?? {})) f[k] = t(v);
      setErrors(f);
      setGeneral(Object.keys(f).length ? null : t(res.messageKey, res.params));
      requestAnimationFrame(() => document.getElementById(f.currentPassword ? "acc-current" : "acc-new")?.focus());
      return;
    }
    setErrors({});
    setGeneral(null);
    setCur("");
    setNext("");
    toast.show(t("toast.passwordChanged"));
  }
  return (
    <form action={submit} className="sh-form" noValidate>
      <PasswordInput
        id="acc-current"
        name="currentPassword"
        label={t("account.password.current")}
        autoComplete="current-password"
        showLabel={t("login.showPassword")}
        hideLabel={t("login.hidePassword")}
        value={cur}
        onChange={(e) => setCur(e.target.value)}
        error={errors.currentPassword}
        required
      />
      <PasswordInput
        id="acc-new"
        name="newPassword"
        label={t("account.password.new")}
        hint={t("invite.password.hint")}
        autoComplete="new-password"
        showLabel={t("login.showPassword")}
        hideLabel={t("login.hidePassword")}
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={errors.newPassword}
        maxLength={200}
        required
      />
      <p className="muted sh-note">{t("shared.account.password.otherSessions")}</p>
      <ErrorLine id="acc-pw-error" text={general} />
      <div>
        <SubmitButton pendingLabel={t("common.saving")} variant="secondary">
          {t("account.password.submit")}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Language radio group (NL / EN). */
export function LanguageForm({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState<Locale>(locale);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    const res = await setLanguageAction(value);
    if (!res.ok) return setError(t(res.messageKey));
    setError(null);
    toast.show(translator(value)("toast.languageChanged"));
    router.refresh();
  }
  return (
    <form action={submit} className="sh-form">
      <fieldset className="field radios" aria-describedby={error ? "acc-lang-error" : undefined}>
        <legend className="sr-only">{t("account.lang.title")}</legend>
        {(["nl", "en"] as const).map((l) => (
          <label key={l} className="check" htmlFor={`acc-lang-${l}`}>
            <input type="radio" id={`acc-lang-${l}`} name="lang" value={l} checked={value === l} onChange={() => setValue(l)} />
            <span lang={l}>{t(`account.lang.${l}`)}</span>
          </label>
        ))}
      </fieldset>
      <ErrorLine id="acc-lang-error" text={error} />
      <div>
        <SubmitButton pendingLabel={t("common.saving")} variant="secondary" disabled={value === locale}>
          {t("common.save")}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Notification groups: checked = receive (B-MAIL-2). */
export function NotifyForm({ locale, groups, muted }: { locale: Locale; groups: string[]; muted: string[] }) {
  const t = useT(locale);
  const toast = useToast();
  const [receive, setReceive] = useState<string[]>(groups.filter((g) => !muted.includes(g)));
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    const res = await setNotifyAction(receive, groups);
    if (!res.ok) return setError(t(res.messageKey));
    setError(null);
    toast.show(t("toast.notifyChanged"));
  }
  if (!groups.length) return <p className="muted">{t("shared.account.notify.none")}</p>;
  return (
    <form action={submit} className="sh-form">
      <fieldset className="field">
        <legend className="sr-only">{t("account.notify.title")}</legend>
        {groups.map((g) => (
          <Checkbox
            key={g}
            id={`acc-notify-${g}`}
            name="receive"
            value={g}
            label={t(`account.notify.${g}`)}
            checked={receive.includes(g)}
            onChange={(e) => setReceive((cur) => (e.target.checked ? [...cur, g] : cur.filter((x) => x !== g)))}
          />
        ))}
      </fieldset>
      <ErrorLine id="acc-notify-error" text={error} />
      <div>
        <SubmitButton pendingLabel={t("common.saving")} variant="secondary">
          {t("shared.account.notify.save")}
        </SubmitButton>
      </div>
    </form>
  );
}

/** "Uitloggen op alle apparaten" with an in-page confirm. */
export function LogoutAllButton({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("account.logoutAll")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("shared.account.logoutAll.confirm.title")}>
        <p>{t("shared.account.logoutAll.confirm.body")}</p>
        <form action={logoutEverywhereAction} className="dialog__actions">
          <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus>
            {t("common.back")}
          </Button>
          <SubmitButton variant="danger" pendingLabel={t("common.saving")}>
            {t("account.logoutAll")}
          </SubmitButton>
        </form>
      </Dialog>
    </>
  );
}

/** Deletion request (planner and zzp; not admins) with confirm, and withdraw while pending. */
export function DeletionControls({ locale, requestedLabel }: { locale: Locale; requestedLabel: string | null }) {
  const t = useT(locale);
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true } | { ok: false; messageKey: string }>, done: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(t(res.messageKey));
      setError(null);
      setOpen(false);
      toast.show(t(done));
      router.refresh();
    });
  if (requestedLabel) {
    return (
      <div className="sh-form">
        <p className="alert alert--info">{requestedLabel}</p>
        <div>
          <Button variant="secondary" pending={pending} pendingLabel={t("common.saving")} onClick={() => run(withdrawDeletionAction, "shared.account.delete.withdrawn")}>
            {t("shared.account.delete.withdraw")}
          </Button>
        </div>
        <ErrorLine id="acc-del-error" text={error} />
      </div>
    );
  }
  return (
    <div className="sh-form">
      <p className="muted sh-note">{t("shared.account.delete.hint")}</p>
      <div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          {t("shared.account.delete")}
        </Button>
      </div>
      <ErrorLine id="acc-del-error" text={!open ? error : null} />
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={t("shared.account.delete.confirm.title")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus disabled={pending}>
              {t("common.back")}
            </Button>
            <Button variant="danger" pending={pending} pendingLabel={t("common.saving")} onClick={() => run(requestDeletionAction, "shared.account.delete.done")}>
              {t("shared.account.delete.confirm.button")}
            </Button>
          </>
        }
      >
        <p>{t("shared.account.delete.confirm.body")}</p>
        <ErrorLine id="acc-del-dialog-error" text={open ? error : null} />
      </Dialog>
    </div>
  );
}

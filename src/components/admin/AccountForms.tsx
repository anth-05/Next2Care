"use client";

/**
 * Accounts: invite form (role, instelling for planners, functies for zzp'ers), one-time link panel with
 * "Link kopiëren" (clipboard, falls back to selecting the text), and per-row link/deactivate actions.
 */
import { useActionState, useId, useRef, useState } from "react";
import { Button, Field, Select, SubmitButton, useToast } from "@/components/ui";
import { translator } from "@/i18n/messages";
import { FUNCTIONS, type Locale } from "@/lib/constants";
import { ActionButton, ConfirmButton, ErrorBox, fieldError, Hidden, useResultEffect } from "./forms";
import { Icon } from "./Icon";
import type { FormAction } from "./result";

export interface LinkData {
  url: string;
  note: string;
}

/** The one-time link, shown once: read-only field + copy button (clipboard API, else select for manual copy). */
export function LinkPanel({ locale, link }: { locale: Locale; link: LinkData }) {
  const t = translator(locale);
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const uid = useId();
  const [manual, setManual] = useState(false);
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(link.url);
      toast.show(t("common.copied"));
    } catch {
      const el = ref.current;
      el?.focus();
      el?.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      if (ok) toast.show(t("common.copied"));
      else setManual(true);
    }
  };
  return (
    <div className="adm-link" role="status">
      <p>{link.note}</p>
      <label className="field__label" htmlFor={uid}>
        {t("admin.accounts.link")}
      </label>
      <div className="adm-link__row">
        <input id={uid} ref={ref} className="input mono adm-link__input" readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} />
        <Button variant="primary" onClick={copy}>
          <Icon name="copy" size={20} />
          {t("common.copyLink")}
        </Button>
      </div>
      {manual ? <p className="field__hint">{t("admin.accounts.copyManual")}</p> : null}
      <p className="field__hint">{t("admin.accounts.linkOnce")}</p>
    </div>
  );
}

export function InviteForm({
  locale,
  action,
  institutions,
  defaultRole,
  defaultInstitution,
}: {
  locale: Locale;
  action: FormAction<LinkData>;
  institutions: { id: string; name: string }[];
  defaultRole: "planner" | "zzp" | "admin";
  defaultInstitution?: string;
}) {
  const t = translator(locale);
  const uid = useId();
  const ref = useRef<HTMLFormElement>(null);
  const [role, setRole] = useState(defaultRole);
  const [state, formAction] = useActionState(action, null);
  const [link, setLink] = useState<LinkData | null>(null);
  useResultEffect(state, (s) => {
    if (s.data) setLink(s.data);
    ref.current?.reset();
  });
  const ids = { role: `${uid}-r`, name: `${uid}-n`, email: `${uid}-e`, institutionId: `${uid}-i`, functions: `${uid}-f` };
  const fnErr = fieldError(state, "functions");
  return (
    <div className="adm-stack">
      {link ? <LinkPanel locale={locale} link={link} /> : null}
      <form ref={ref} action={formAction} className="adm-form" noValidate>
        <ErrorBox state={state} fieldIds={ids} />
        <Select
          id={ids.role}
          name="role"
          label={t("admin.accounts.invite.role")}
          value={role}
          onChange={(e) => setRole(e.target.value as typeof role)}
          options={(["planner", "zzp", "admin"] as const).map((r) => ({ value: r, label: t(`admin.role.${r}`) }))}
        />
        {role === "planner" ? (
          <Select
            id={ids.institutionId}
            name="institutionId"
            label={t("admin.accounts.invite.institution")}
            defaultValue={defaultInstitution ?? ""}
            placeholder=""
            options={institutions.map((i) => ({ value: i.id, label: i.name }))}
            error={fieldError(state, "institutionId")}
            required
          />
        ) : null}
        {role === "zzp" ? (
          <fieldset className="adm-checks" id={ids.functions} aria-describedby={fnErr ? `${ids.functions}-err` : undefined}>
            <legend className="field__label">{t("zzp.profile.functions")}</legend>
            {FUNCTIONS.map((f) => (
              <label key={f} className="check">
                <input type="checkbox" name="functions" value={f} />
                <span>{t(`function.${f}`)}</span>
              </label>
            ))}
            {fnErr ? (
              <p className="field__error" id={`${ids.functions}-err`}>
                <span aria-hidden="true">!</span>
                <span>{fnErr}</span>
              </p>
            ) : null}
          </fieldset>
        ) : null}
        <Field id={ids.name} name="name" label={t("admin.accounts.invite.name")} autoComplete="off" error={fieldError(state, "name")} required maxLength={80} />
        <Field id={ids.email} name="email" type="email" inputMode="email" autoComplete="off" label={t("admin.accounts.invite.email")} error={fieldError(state, "email")} required maxLength={254} />
        <div className="adm-form-actions">
          <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
            {t("admin.accounts.invite.submit")}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}

/** Row actions: new invite link (invited) / reset link (active), deactivate (confirm) / reactivate. */
export function AccountActions({
  locale,
  user,
  isSelf,
  linkAction,
  deactivate,
  reactivate,
}: {
  locale: Locale;
  user: { id: string; name: string; active: boolean; invited: boolean };
  isSelf: boolean;
  linkAction: FormAction<LinkData>;
  deactivate: FormAction;
  reactivate: FormAction;
}) {
  const t = translator(locale);
  const [state, formAction] = useActionState(linkAction, null);
  useResultEffect(state);
  return (
    <div className="adm-row-actions">
      <div className="adm-btnrow">
        {user.active ? (
          <form action={formAction} className="adm-inline-form">
            <Hidden values={{ userId: user.id, name: user.name }} />
            <SubmitButton variant="secondary" size="sm" pendingLabel={t("common.saving")}>
              {user.invited ? t("admin.accounts.reissue") : t("admin.accounts.resetLink")}
            </SubmitButton>
          </form>
        ) : null}
        {user.active ? (
          isSelf ? (
            <span className="muted adm-small">{t("admin.accounts.self")}</span>
          ) : (
            <ConfirmButton
              action={deactivate}
              values={{ userId: user.id }}
              trigger={t("admin.accounts.deactivate")}
              title={t("admin.accounts.deactivate.title", { name: user.name })}
              body={<p>{t("admin.accounts.deactivate.body", { name: user.name })}</p>}
              confirmLabel={t("admin.accounts.deactivate.button")}
              backLabel={t("common.back")}
              pendingLabel={t("common.saving")}
            />
          )
        ) : (
          <ActionButton action={reactivate} values={{ userId: user.id }} label={t("admin.accounts.reactivate")} pendingLabel={t("common.saving")} />
        )}
      </div>
      {state && !state.ok ? (
        <p className="adm-inline-error" role="alert">
          {state.message}
        </p>
      ) : null}
      {state && state.ok && state.data ? <LinkPanel locale={locale} link={state.data} /> : null}
    </div>
  );
}

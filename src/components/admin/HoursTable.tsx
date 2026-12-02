"use client";

/**
 * /beheer/uren table: per opdracht the hours, rate, amount and status; bulk select →
 * "Markeer als gefactureerd" / "Markeer als betaald" (confirm, the zzp'er sees it right away);
 * Akkoord / Terugsturen on submitted hours. Stacks into rows on phones.
 */
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { Button, Dialog, SubmitButton } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { DisplayStatus, Locale } from "@/lib/constants";
import { dayShort, daySr, hoursShort, money } from "./format";
import { ErrorBox, useResultEffect } from "./forms";
import { HoursActions } from "./HoursActions";
import type { FormAction } from "./result";
import { StatusPill } from "./StatusPill";

export interface HoursRow {
  id: string;
  date: string;
  zzpName: string;
  zzpProfileId: string | null;
  institutionName: string;
  departmentName: string;
  workedMinutes: number | null;
  rateCents: number | null;
  amountCents: number | null;
  status: DisplayStatus;
  hoursStatus: "submitted" | "approved" | "returned" | null;
  selectable: boolean;
}

function BulkForm({ action, ids, label, locale, confirm, onDone }: { action: FormAction<{ updated: number; skipped: number }>; ids: string[]; label: string; locale: Locale; confirm?: string; onDone: () => void }) {
  const t = translator(locale);
  const [state, formAction] = useActionState(action, null);
  const [open, setOpen] = useState(false);
  useResultEffect(state, () => {
    setOpen(false);
    onDone();
  });
  const inputs = ids.map((id) => <input key={id} type="hidden" name="shiftIds" value={id} />);
  if (!confirm) {
    return (
      <form action={formAction} className="adm-inline-form">
        {inputs}
        <SubmitButton variant="secondary" size="sm" disabled={!ids.length} pendingLabel={t("common.saving")}>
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
  return (
    <>
      <Button variant="secondary" size="sm" disabled={!ids.length} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={label}>
        <form action={formAction} className="adm-dialog-form">
          {inputs}
          <p>{confirm}</p>
          <ErrorBox state={state} />
          <div className="dialog__actions">
            <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus>
              {t("common.back")}
            </Button>
            <SubmitButton variant="primary" pendingLabel={t("common.saving")}>
              {label}
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function HoursTable({
  locale,
  rows,
  totals,
  invoiceAction,
  paidAction,
  approveAction,
  returnAction,
}: {
  locale: Locale;
  rows: HoursRow[];
  totals: { workedMinutes: number; amountCents: number };
  invoiceAction: FormAction<{ updated: number; skipped: number }>;
  paidAction: FormAction<{ updated: number; skipped: number }>;
  approveAction: FormAction;
  returnAction: FormAction;
}) {
  const t = translator(locale);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectable = useMemo(() => rows.filter((r) => r.selectable).map((r) => r.id), [rows]);
  const ids = [...selected].filter((id) => selectable.includes(id));
  const allOn = selectable.length > 0 && ids.length === selectable.length;
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const clear = () => setSelected(new Set());

  return (
    <div className="adm-hours">
      <div className="adm-table-wrap" role="region" tabIndex={0} aria-label={t("admin.hours.title")}>
        <table className="adm-table adm-table--stack">
          <thead>
            <tr>
              <th scope="col" className="sel-col">
                <label className="adm-selbox">
                  <input type="checkbox" checked={allOn} disabled={!selectable.length} onChange={() => setSelected(allOn ? new Set() : new Set(selectable))} />
                  <span className="sr-only">{t("admin.hours.selectAll")}</span>
                </label>
              </th>
              <th scope="col">{t("admin.hours.col.date")}</th>
              <th scope="col">{t("admin.hours.col.zzp")}</th>
              <th scope="col">{t("admin.hours.col.institution")}</th>
              <th scope="col" className="num-col">{t("admin.hours.col.hours")}</th>
              <th scope="col" className="num-col">{t("admin.hours.col.rate")}</th>
              <th scope="col" className="num-col">{t("admin.hours.col.amount")}</th>
              <th scope="col">{t("admin.hours.col.status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={selected.has(r.id) ? "is-selected" : undefined}>
                <td className="sel-col">
                  {r.selectable ? (
                    <label className="adm-selbox">
                      <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                      <span className="sr-only">{t("admin.hours.selectRow", { date: daySr(r.date, locale), name: r.zzpName })}</span>
                    </label>
                  ) : null}
                </td>
                <td data-label={t("admin.hours.col.date")} className="mono">
                  <Link href={`/beheer/opdrachten/${r.id}`}>
                    <span aria-hidden="true">{dayShort(r.date, locale)}</span>
                    <span className="sr-only">{daySr(r.date, locale)}</span>
                  </Link>
                </td>
                <td data-label={t("admin.hours.col.zzp")}>{r.zzpProfileId ? <Link href={`/beheer/zzp/${r.zzpProfileId}`}>{r.zzpName}</Link> : r.zzpName}</td>
                <td data-label={t("admin.hours.col.institution")}>
                  {r.institutionName}
                  <span className="muted"> · {r.departmentName}</span>
                </td>
                <td data-label={t("admin.hours.col.hours")} className="num-col mono">
                  {r.workedMinutes !== null ? hoursShort(r.workedMinutes, locale) : "–"}
                </td>
                <td data-label={t("admin.hours.col.rate")} className="num-col mono">
                  {r.rateCents !== null ? money(r.rateCents, locale) : "–"}
                </td>
                <td data-label={t("admin.hours.col.amount")} className="num-col mono">
                  {r.amountCents !== null ? money(r.amountCents, locale) : "–"}
                </td>
                <td data-label={t("admin.hours.col.status")}>
                  {r.hoursStatus ? <StatusPill status={r.status} label={t(`status.${r.status}`)} /> : <span className="muted">{t("admin.hours.none")}</span>}
                  {r.hoursStatus === "submitted" ? (
                    <div className="adm-cell-actions">
                      <HoursActions locale={locale} shiftId={r.id} approveAction={approveAction} returnAction={returnAction} />
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="sel-col" />
              <th scope="row" colSpan={3}>
                {t("admin.hours.total")}
              </th>
              <td className="num-col mono" data-label={t("admin.hours.col.hours")}>
                {hoursShort(totals.workedMinutes, locale)}
              </td>
              <td className="num-col" />
              <td className="num-col mono" data-label={t("admin.hours.col.amount")}>
                {money(totals.amountCents, locale)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="adm-bulkbar" aria-live="polite">
        <span className="adm-bulkbar__count">{ids.length ? t("admin.hours.selected", { count: ids.length }) : t("admin.hours.selectHint")}</span>
        <BulkForm action={invoiceAction} ids={ids} label={t("admin.hours.markInvoiced")} locale={locale} onDone={clear} />
        <BulkForm action={paidAction} ids={ids} label={t("admin.hours.markPaid")} locale={locale} confirm={t("admin.hours.markPaid.confirm", { count: ids.length })} onDone={clear} />
      </div>
      <p className="muted adm-small">{t("admin.hours.notApproved")}</p>
    </div>
  );
}

/** CSV export with the personal-data warning (B-SEC-8); the download itself is a route handler (audited). */
export function ExportButton({ locale, month, monthLabel }: { locale: Locale; month: string; monthLabel: string }) {
  const t = translator(locale);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        {t("admin.hours.export")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("admin.hours.export.title", { month: monthLabel })}>
        <p>{t("admin.hours.export.body")}</p>
        <div className="dialog__actions">
          <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus>
            {t("common.back")}
          </Button>
          <a href={`/beheer/uren/export?month=${month}`} className="btn btn--primary" download onClick={() => setOpen(false)}>
            {t("admin.hours.export.button")}
          </a>
        </div>
      </Dialog>
    </>
  );
}

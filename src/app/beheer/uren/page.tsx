import Link from "next/link";
import { monthLabel, shiftMonth } from "@/components/admin/format";
import { ExportButton, HoursTable, type HoursRow } from "@/components/admin/HoursTable";
import { PageHead } from "@/components/admin/PageHead";
import { PeriodBar, href } from "@/components/admin/WeekBar";
import { LiveRefresh } from "@/components/shell";
import { Alert, EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { listHoursAdmin, listInstitutions } from "@/server/services";
import { now } from "@/server/clock";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { adminTitle, isId, isMonth, sp } from "../_lib/meta";
import { approveHoursAction, markInvoicedAction, markPaidAction, returnHoursAction } from "./actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.hours.title");

const STATUS = ["none", "submitted", "returned", "approved", "invoiced", "paid"] as const;
type StatusFilter = (typeof STATUS)[number];

/** /beheer/uren: month overview of hours, approve/return, mark invoiced/paid, CSV export. */
export default async function AdminHoursPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const current = todayInAmsterdam(now()).slice(0, 7);
  const month = isMonth(sp(params, "month")) ? sp(params, "month")! : current;
  const inst = isId(sp(params, "inst")) ? sp(params, "inst") : undefined;
  const stRaw = sp(params, "status");
  const status = (STATUS as readonly string[]).includes(stRaw ?? "") ? (stRaw as StatusFilter) : undefined;

  const [data, institutions] = await Promise.all([listHoursAdmin(actor, { month, institutionId: inst }), listInstitutions(actor, { includeInactive: true })]);
  const match = (s: (typeof data.items)[number]) => {
    const h = s.hours;
    switch (status) {
      case "none":
        return !h;
      case "submitted":
      case "returned":
        return h?.status === status;
      case "approved":
        return h?.status === "approved" && !h.invoicedAt;
      case "invoiced":
        return Boolean(h?.invoicedAt) && !h?.paidAt;
      case "paid":
        return Boolean(h?.paidAt);
      default:
        return true;
    }
  };
  const items = data.items.filter(match);
  const rows: HoursRow[] = items.map((s) => {
    const rate = s.placement?.agreedRateCents ?? s.rateCents;
    const worked = s.hours?.workedMinutes ?? null;
    return {
      id: s.id,
      date: s.date,
      zzpName: s.placement?.name ?? "",
      zzpProfileId: s.placement?.zzpProfileId ?? null,
      institutionName: s.institutionName,
      departmentName: s.departmentName,
      workedMinutes: worked,
      rateCents: rate,
      amountCents: worked !== null && rate !== null ? Math.round((worked * rate) / 60) : null,
      status: s.displayStatus,
      hoursStatus: s.hours?.status ?? null,
      selectable: s.hours?.status === "approved" && !s.hours.paidAt,
    };
  });
  const totals = rows.reduce((a, r) => ({ workedMinutes: a.workedMinutes + (r.workedMinutes ?? 0), amountCents: a.amountCents + (r.amountCents ?? 0) }), { workedMinutes: 0, amountCents: 0 });
  const label = monthLabel(month, locale);
  const filters = { inst, status };
  const filtered = Boolean(inst || status);

  return (
    <div className="adm-page">
      <LiveRefresh />
      <PageHead title={t("admin.hours.title")} lead={t("admin.hours.lead")} actions={<ExportButton locale={locale} month={month} monthLabel={label} />} />
      <PeriodBar
        locale={locale}
        label={label}
        prevHref={href("/beheer/uren", { ...filters, month: shiftMonth(month, -1) })}
        nextHref={href("/beheer/uren", { ...filters, month: shiftMonth(month, 1) })}
        todayHref={month !== current ? href("/beheer/uren", filters) : undefined}
        prevLabel={t("common.prevMonth")}
        nextLabel={t("common.nextMonth")}
      />
      <form method="get" action="/beheer/uren" className="adm-filters">
        <input type="hidden" name="month" value={month} />
        <div className="field">
          <label className="field__label" htmlFor="h-inst">
            {t("admin.hours.col.institution")}
          </label>
          <select id="h-inst" name="inst" className="select" defaultValue={inst ?? ""}>
            <option value="">{t("zzp.open.filter.institution.all")}</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="h-status">
            {t("admin.hours.col.status")}
          </label>
          <select id="h-status" name="status" className="select" defaultValue={status ?? ""}>
            <option value="">{t("admin.opdrachten.filter.all")}</option>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {t(`admin.hours.filter.${s}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="adm-filters__buttons">
          <button type="submit" className="btn btn--secondary">
            {t("admin.filter.apply")}
          </button>
          {filtered ? (
            <Link href={href("/beheer/uren", { month })} className="btn btn--ghost">
              {t("zzp.open.filter.clear")}
            </Link>
          ) : null}
        </div>
      </form>
      <Alert kind="info">{t("admin.hours.privacy")}</Alert>
      {rows.length ? (
        <HoursTable
          locale={locale}
          rows={rows}
          totals={totals}
          invoiceAction={markInvoicedAction}
          paidAction={markPaidAction}
          approveAction={approveHoursAction}
          returnAction={returnHoursAction}
        />
      ) : (
        <EmptyState title={filtered ? t("admin.hours.emptyFiltered") : t("admin.hours.empty", { month: label })} />
      )}
    </div>
  );
}

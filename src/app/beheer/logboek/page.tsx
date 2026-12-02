import Link from "next/link";
import { auditLabel, Diff } from "@/components/admin/audit";
import { dayLong, isoDay, timeOf } from "@/components/admin/format";
import { PageHead } from "@/components/admin/PageHead";
import { href } from "@/components/admin/WeekBar";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { listAuditLog, listUsers } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle, isDate, isId, sp } from "../_lib/meta";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.log.title");

const ENTITIES = ["shift", "institution", "user", "zzpProfile", "settings", "export", "system"] as const;
const PAGE_SIZE = 50;

/** /beheer/logboek: audit log, day-grouped, filters (soort, persoon, periode), paging. Read-only. */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const entityRaw = sp(params, "type");
  const entity = (ENTITIES as readonly string[]).includes(entityRaw ?? "") ? entityRaw : undefined;
  const person = isId(sp(params, "person")) ? sp(params, "person") : undefined;
  const from = isDate(sp(params, "from")) ? sp(params, "from") : undefined;
  const to = isDate(sp(params, "to")) ? sp(params, "to") : undefined;
  const page = Math.max(1, Math.min(10_000, Number(sp(params, "page")) || 1));
  const [log, people] = await Promise.all([
    listAuditLog(actor, { entity, actorId: person, from, to, page, pageSize: PAGE_SIZE }),
    listUsers(actor, {}),
  ]);
  const pages = Math.max(1, Math.ceil(log.total / PAGE_SIZE));
  const filters = { type: entity, person, from, to };
  const filtered = Boolean(entity || person || from || to);
  const groups: { day: string; items: typeof log.items }[] = [];
  for (const e of log.items) {
    const d = isoDay(e.at);
    if (groups[groups.length - 1]?.day !== d) groups.push({ day: d, items: [] });
    groups[groups.length - 1].items.push(e);
  }

  return (
    <div className="adm-page">
      <PageHead title={t("admin.log.title")} lead={t("admin.log.lead")} />
      <form method="get" action="/beheer/logboek" className="adm-filters">
        <div className="field">
          <label className="field__label" htmlFor="l-type">
            {t("admin.log.filter.type")}
          </label>
          <select id="l-type" name="type" className="select" defaultValue={entity ?? ""}>
            <option value="">{t("admin.opdrachten.filter.all")}</option>
            {ENTITIES.map((e) => (
              <option key={e} value={e}>
                {t(`admin.log.entity.${e}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="l-person">
            {t("admin.log.filter.person")}
          </label>
          <select id="l-person" name="person" className="select" defaultValue={person ?? ""}>
            <option value="">{t("admin.opdrachten.filter.all")}</option>
            {people.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="adm-period-fields">
          <legend className="field__label">{t("admin.log.filter.period")}</legend>
          <div className="adm-form-row adm-form-row--2">
            <div className="field">
              <label className="field__label" htmlFor="l-from">
                {t("admin.log.from")}
              </label>
              <input id="l-from" name="from" type="date" className="input" defaultValue={from ?? ""} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="l-to">
                {t("admin.log.to")}
              </label>
              <input id="l-to" name="to" type="date" className="input" defaultValue={to ?? ""} />
            </div>
          </div>
        </fieldset>
        <div className="adm-filters__buttons">
          <button type="submit" className="btn btn--secondary">
            {t("admin.filter.apply")}
          </button>
          {filtered ? (
            <Link href="/beheer/logboek" className="btn btn--ghost">
              {t("zzp.open.filter.clear")}
            </Link>
          ) : null}
        </div>
      </form>

      {log.items.length ? (
        <div className="adm-table-wrap" role="region" tabIndex={0} aria-label={t("admin.log.title")}>
          <table className="adm-table adm-table--stack adm-log">
            <thead>
              <tr>
                <th scope="col">{t("admin.log.col.time")}</th>
                <th scope="col">{t("admin.log.col.who")}</th>
                <th scope="col">{t("admin.log.col.what")}</th>
                <th scope="col">{t("admin.log.col.change")}</th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.day}>
                <tr className="adm-log__day">
                  <th scope="rowgroup" colSpan={4}>
                    {dayLong(g.day, locale)}
                  </th>
                </tr>
                {g.items.map((e) => (
                  <tr key={e.id}>
                    <td data-label={t("admin.log.col.time")} className="mono">
                      <time dateTime={e.at}>{timeOf(e.at, locale)}</time>
                    </td>
                    <td data-label={t("admin.log.col.who")}>{e.actorName ?? t(e.actorRole ? `admin.log.role.${e.actorRole}` : "admin.log.system")}</td>
                    <td data-label={t("admin.log.col.what")}>
                      {e.entity === "shift" && e.entityId ? <Link href={`/beheer/opdrachten/${e.entityId}`}>{auditLabel(t, e.action)}</Link> : auditLabel(t, e.action)}
                    </td>
                    <td data-label={t("admin.log.col.change")}>
                      <Diff before={e.before} after={e.after} />
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <EmptyState title={t("admin.log.empty")} />
      )}

      {pages > 1 ? (
        <nav className="adm-pager" aria-label={t("admin.pager.label")}>
          {page > 1 ? (
            <Link href={href("/beheer/logboek", { ...filters, page: page - 1 })} className="btn btn--secondary btn--sm" rel="prev">
              {t("admin.pager.prev")}
            </Link>
          ) : null}
          <span className="mono">{t("admin.pager.of", { page, pages })}</span>
          {page < pages ? (
            <Link href={href("/beheer/logboek", { ...filters, page: page + 1 })} className="btn btn--secondary btn--sm" rel="next">
              {t("admin.pager.next")}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

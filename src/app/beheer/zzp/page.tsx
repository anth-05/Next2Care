import Link from "next/link";
import { dateMedium, dayShort } from "@/components/admin/format";
import { PageHead } from "@/components/admin/PageHead";
import { Chip } from "@/components/admin/StatusPill";
import { href } from "@/components/admin/WeekBar";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { FUNCTIONS, type CareFunction } from "@/lib/constants";
import { listZzps, type ZzpListRow } from "@/server/services";
import { requireUser } from "@/server/session";
import { adminTitle, sp } from "../_lib/meta";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.zzp.title");

const needsBig = (z: ZzpListRow) => z.functions.includes("verpleegkundige") && (!z.bigValid || z.bigExpiresSoon);

/** /beheer/zzp: zzp'ers with functie codes, check chips (BIG ok/verlopen, VOG), last placement. Sortable. */
export default async function ZzpListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const q = sp(params, "q");
  const fnRaw = sp(params, "fn");
  const fn = (FUNCTIONS as readonly string[]).includes(fnRaw ?? "") ? (fnRaw as CareFunction) : undefined;
  const checks = sp(params, "checks") === "1";
  const sort = sp(params, "sort") === "last" ? "last" : "name";
  let rows = await listZzps(actor, { q, function: fn });
  if (checks) rows = rows.filter(needsBig);
  if (sort === "last") rows = [...rows].sort((a, b) => (b.lastPlacementDate ?? "").localeCompare(a.lastPlacementDate ?? ""));
  const filtered = Boolean(q || fn || checks);
  const base = { q, fn, checks: checks ? "1" : undefined };

  return (
    <div className="adm-page">
      <PageHead
        title={t("admin.zzp.title")}
        lead={t("admin.zzp.lead")}
        actions={
          <Link href="/beheer/accounts?invite=zzp" className="btn btn--secondary">
            {t("admin.accounts.invite")}
          </Link>
        }
      />
      <form method="get" action="/beheer/zzp" className="adm-filters" role="search">
        <div className="field">
          <label className="field__label" htmlFor="zq">
            {t("admin.zzp.search")}
          </label>
          <input id="zq" name="q" type="search" className="input" defaultValue={q ?? ""} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="zfn">
            {t("form.opdracht.function")}
          </label>
          <select id="zfn" name="fn" className="select" defaultValue={fn ?? ""}>
            <option value="">{t("admin.opdrachten.filter.all")}</option>
            {FUNCTIONS.map((f) => (
              <option key={f} value={f}>
                {t(`function.${f}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="check adm-filters__check" htmlFor="zchecks">
          <input type="checkbox" id="zchecks" name="checks" value="1" defaultChecked={checks} />
          <span>{t("admin.zzp.filter.checks")}</span>
        </label>
        <input type="hidden" name="sort" value={sort} />
        <div className="adm-filters__buttons">
          <button type="submit" className="btn btn--secondary">
            {t("admin.filter.apply")}
          </button>
          {filtered ? (
            <Link href="/beheer/zzp" className="btn btn--ghost">
              {t("zzp.open.filter.clear")}
            </Link>
          ) : null}
        </div>
      </form>

      {rows.length ? (
        <div className="adm-table-wrap" role="region" tabIndex={0} aria-label={t("admin.zzp.title")}>
          <table className="adm-table adm-table--stack">
            <thead>
              <tr>
                <th scope="col" aria-sort={sort === "name" ? "ascending" : undefined}>
                  <Link href={href("/beheer/zzp", { ...base, sort: "name" })}>{t("admin.zzp.col.name")}</Link>
                </th>
                <th scope="col">{t("admin.zzp.col.functions")}</th>
                <th scope="col">{t("admin.zzp.col.checks")}</th>
                <th scope="col" aria-sort={sort === "last" ? "descending" : undefined}>
                  <Link href={href("/beheer/zzp", { ...base, sort: "last" })}>{t("admin.zzp.col.lastPlacement")}</Link>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((z) => (
                <tr key={z.id}>
                  <th scope="row" data-label={t("admin.zzp.col.name")}>
                    <Link href={`/beheer/zzp/${z.id}`}>{z.name}</Link>
                    {!z.active ? <span className="muted"> · {t("admin.zzp.noLogin")}</span> : null}
                    {z.deletionRequestedAt ? <span className="muted"> · {t("admin.zzp.deletionRequested")}</span> : null}
                  </th>
                  <td data-label={t("admin.zzp.col.functions")}>
                    <span className="adm-codes">
                      {z.functions.map((f) => (
                        <abbr key={f} title={t(`function.${f}`)} className="adm-code">
                          {t(`admin.function.code.${f}`)}
                        </abbr>
                      ))}
                    </span>
                  </td>
                  <td data-label={t("admin.zzp.col.checks")}>
                    <span className="adm-chips">
                      {z.functions.includes("verpleegkundige") || z.bigResult ? (
                        z.bigValid ? (
                          z.bigExpiresSoon ? (
                            <Chip problem>{t("admin.zzp.chip.bigSoon", { date: z.bigCheckedAt ? dateMedium(z.bigCheckedAt, locale) : "" })}</Chip>
                          ) : (
                            <Chip icon="shield">{t("admin.zzp.chip.bigOk")}</Chip>
                          )
                        ) : z.bigCheckedAt ? (
                          <Chip problem>{t("admin.signups.chip.bigExpired")}</Chip>
                        ) : (
                          <Chip problem>{t("admin.signups.chip.bigMissing")}</Chip>
                        )
                      ) : null}
                      {z.vogSeenAt ? <Chip icon="check">{t("admin.signups.chip.vog", { date: dateMedium(z.vogSeenAt, locale) })}</Chip> : <Chip problem>{t("admin.signups.chip.vogMissing")}</Chip>}
                    </span>
                  </td>
                  <td data-label={t("admin.zzp.col.lastPlacement")} className="mono">
                    {z.lastPlacementDate ? dayShort(z.lastPlacementDate, locale) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filtered ? (
        <EmptyState title={t("admin.zzp.emptyFiltered")} action={<Link href="/beheer/zzp">{t("zzp.open.filter.clear")}</Link>} />
      ) : (
        <EmptyState title={t("admin.zzp.empty")} action={<Link href="/beheer/accounts?invite=zzp">{t("admin.accounts.invite")}</Link>} />
      )}
    </div>
  );
}

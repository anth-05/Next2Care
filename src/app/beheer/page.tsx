import Link from "next/link";
import { AdminStrip } from "@/components/admin/AdminStrip";
import { dayShort } from "@/components/admin/format";
import { Icon, type IconName } from "@/components/admin/Icon";
import { PageHead, Section } from "@/components/admin/PageHead";
import { LiveRefresh } from "@/components/shell";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { adminOverview, listShiftsAdmin } from "@/server/services";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { addDays, shiftInstants, todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { adminTitle } from "./_lib/meta";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.today.title");

/** /beheer: what needs me today (Actie nodig), today's opdrachten, per-instelling fill. */
export default async function AdminTodayPage() {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const at = now();
  const today = todayInAmsterdam(at);
  const threshold = getConfig().presumptionRateThresholdCents;

  const [overview, todayList, soonList] = await Promise.all([
    adminOverview(actor),
    listShiftsAdmin(actor, { from: today, to: today, pageSize: 200 }),
    listShiftsAdmin(actor, { status: "open", from: today, to: addDays(today, 2), pageSize: 200 }),
  ]);
  const limit = at.getTime() + 48 * 3_600_000;
  const open48 = soonList.items
    .filter((s) => {
      const { startsAt } = shiftInstants(s.date, s.start, s.end);
      return startsAt.getTime() > at.getTime() && startsAt.getTime() <= limit;
    })
    .sort((a, b) => Number(b.urgent) - Number(a.urgent));

  type ActionRow = { count: number; key: string; href: string; icon: IconName; danger?: boolean };
  const rows: ActionRow[] = [
    { count: overview.signupsToConfirm, key: "admin.today.action.signups", href: "/beheer/aanmeldingen", icon: "inbox" },
    { count: overview.urgentOpen, key: "admin.today.action.urgent", href: "/beheer/opdrachten?urgent=1", icon: "triangle-alert", danger: true },
    { count: open48.length, key: "admin.today.action.open48", href: "#open48", icon: "circle" },
    { count: overview.hoursSubmitted, key: "admin.today.action.hours", href: "/beheer/uren?status=submitted", icon: "file-clock" },
    { count: overview.toInvoice, key: "admin.today.action.invoice", href: "/beheer/uren?status=approved", icon: "receipt" },
    { count: overview.deletionRequests, key: "admin.today.action.deletions", href: "/beheer/verwijderverzoeken", icon: "trash" },
    { count: overview.checksNeeded, key: "admin.today.action.checks", href: "/beheer/zzp?checks=1", icon: "shield" },
  ];
  const actions = rows.filter((a) => a.count > 0);

  const stats = [
    { n: open48.length, label: t("admin.today.stat.open48"), href: "#open48" },
    { n: overview.urgentOpen, label: t("admin.today.stat.urgent"), href: "/beheer/opdrachten?urgent=1" },
    { n: overview.signupsToConfirm, label: t("admin.today.stat.signups"), href: "/beheer/aanmeldingen" },
    { n: overview.toInvoice, label: t("admin.today.stat.invoice"), href: "/beheer/uren?status=approved" },
  ];

  return (
    <div className="adm-page">
      <LiveRefresh />
      <PageHead eyebrow={`${t("admin.today.title")} · ${dayShort(today, locale)}`} title={t("admin.today.title")} />

      <ul className="adm-stats" aria-label={t("admin.today.stat.label")}>
        {stats.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className="adm-stat">
              <span className="adm-stat__n">{s.n}</span>
              <span className="adm-stat__label">{s.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="adm-split">
        <Section id="actie" title={t("admin.today.action")} className="adm-split__side">
          {actions.length ? (
            <ul className="adm-actions-list">
              {actions.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} className={a.danger ? "adm-action-row adm-action-row--danger" : "adm-action-row"}>
                    <Icon name={a.icon} size={20} />
                    <span>{t(a.key, { count: a.count })}</span>
                    <Icon name="chevron-right" size={20} className="adm-action-row__chev" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t("admin.today.action.none")} />
          )}
        </Section>

        <Section id="vandaag" title={t("admin.today.list")} className="adm-split__main">
          {todayList.items.length ? (
            <div className="adm-strips">
              {todayList.items.map((s) => (
                <AdminStrip key={s.id} shift={s} locale={locale} thresholdCents={threshold} compact />
              ))}
            </div>
          ) : (
            <EmptyState title={t("admin.today.empty")} body={t("admin.today.empty.body")} action={<Link href="/beheer/opdrachten/nieuw">{t("admin.opdrachten.new")}</Link>} />
          )}
        </Section>
      </div>

      <Section id="open48" title={t("admin.today.open48")}>
        {open48.length ? (
          <div className="adm-strips">
            {open48.map((s) => (
              <AdminStrip
                key={s.id}
                shift={s}
                locale={locale}
                thresholdCents={threshold}
                showDate
                actions={
                  <Link href={`/beheer/opdrachten/${s.id}#aanbieden`} className="btn btn--secondary btn--sm">
                    {t("admin.detail.offer")}
                  </Link>
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState title={t("admin.today.open48.empty")} />
        )}
      </Section>

      <Section id="per-instelling" title={t("admin.today.byInstitution")}>
        <p className="adm-lead">{t("admin.today.byInstitution.lead")}</p>
        {overview.byInstitution.length ? (
          <div className="adm-table-wrap" tabIndex={0} role="region" aria-label={t("admin.today.byInstitution")}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">{t("admin.today.col.institution")}</th>
                  <th scope="col" className="num-col">{t("admin.today.col.open")}</th>
                  <th scope="col" className="num-col">{t("admin.today.col.signedUp")}</th>
                  <th scope="col" className="num-col">{t("admin.today.col.placed")}</th>
                  <th scope="col" className="num-col">{t("admin.today.col.hoursOpen")}</th>
                </tr>
              </thead>
              <tbody>
                {overview.byInstitution.map((r) => (
                  <tr key={r.institutionId}>
                    <th scope="row">
                      <Link href={`/beheer/opdrachten?inst=${r.institutionId}`}>{r.name}</Link>
                    </th>
                    <td className="num-col mono">{r.open}</td>
                    <td className="num-col mono">{r.signedUp}</td>
                    <td className="num-col mono">{r.placed}</td>
                    <td className="num-col mono">{r.hoursOpen}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={t("admin.inst.empty")} action={<Link href="/beheer/instellingen">{t("admin.inst.add")}</Link>} />
        )}
      </Section>
    </div>
  );
}

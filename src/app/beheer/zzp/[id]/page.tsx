import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminStrip } from "@/components/admin/AdminStrip";
import { dateMedium } from "@/components/admin/format";
import { ActionButton, ConfirmButton } from "@/components/admin/forms";
import { Icon } from "@/components/admin/Icon";
import { PageHead, Section } from "@/components/admin/PageHead";
import { Chip } from "@/components/admin/StatusPill";
import { ZzpChecksForm, ZzpProfileForm } from "@/components/admin/ZzpForms";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { isAppError, type Actor } from "@/server";
import { getUser, getZzpProfile, listShiftsAdmin, type ZzpProfileDTO } from "@/server/services";
import { now } from "@/server/clock";
import { getConfig } from "@/server/config";
import { todayInAmsterdam } from "@/server/rules";
import { requireUser } from "@/server/session";
import { adminTitle, isId } from "../../_lib/meta";
import { deactivateAction, reactivateAction } from "../../accounts/actions";
import { updateZzpChecksAction, updateZzpProfileAction } from "../actions";

export const dynamic = "force-dynamic";
export const generateMetadata = () => adminTitle("admin.zzp.detail");

async function nameOf(actor: Actor, userId: string | null): Promise<string | null> {
  if (!userId) return null;
  return getUser(actor, userId)
    .then((u) => u.name)
    .catch(() => null);
}

/** /beheer/zzp/[id]: profile, Controles (admin-only check fields + BIG-register link), placements, export, deactivate. */
export default async function ZzpDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser("admin");
  const t = await getT();
  const locale = await getLocale();
  const { id } = await params;
  if (!isId(id)) notFound();
  let p: ZzpProfileDTO;
  try {
    p = await getZzpProfile(actor, id);
  } catch (e) {
    if (isAppError(e) && e.code === "not_found") notFound();
    throw e;
  }
  const [user, history, bigBy, vogBy] = await Promise.all([
    p.userId ? getUser(actor, p.userId).catch(() => null) : Promise.resolve(null),
    listShiftsAdmin(actor, { zzpProfileId: p.id, pageSize: 200 }),
    nameOf(actor, p.checks.bigCheckedBy),
    nameOf(actor, p.checks.vogCheckedBy),
  ]);
  const placements = history.items.filter((s) => s.placement?.zzpProfileId === p.id).reverse();
  const threshold = getConfig().presumptionRateThresholdCents;
  const isSelf = user?.id === actor.id;

  return (
    <div className="adm-page">
      <PageHead
        back={{ href: "/beheer/zzp", label: t("admin.zzp.title") }}
        title={p.name}
        lead={p.functions.map((f) => t(`function.${f}`)).join(", ")}
        actions={
          p.userId ? (
            <a href={`/beheer/accounts/${p.userId}/export`} className="btn btn--secondary" download>
              <Icon name="download" size={20} />
              {t("admin.zzp.export")}
            </a>
          ) : null
        }
      />
      <div className="adm-chips adm-head-chips">
        {p.functions.includes("verpleegkundige") ? (
          p.checks.bigValid ? (
            <Chip icon="shield">{t("admin.signups.chip.bigOk", { date: p.checks.bigCheckedAt ? dateMedium(p.checks.bigCheckedAt, locale) : "" })}</Chip>
          ) : (
            <Chip problem>{p.checks.bigCheckedAt ? t("admin.signups.chip.bigExpired") : t("admin.signups.chip.bigMissing")}</Chip>
          )
        ) : null}
        {p.checks.vogSeenAt ? <Chip icon="check">{t("admin.signups.chip.vog", { date: dateMedium(p.checks.vogSeenAt, locale) })}</Chip> : <Chip problem>{t("admin.signups.chip.vogMissing")}</Chip>}
        {user && !user.active ? <Chip icon="circle-slash">{t("admin.accounts.tab.inactive")}</Chip> : null}
        {p.deletionRequestedAt ? <Chip problem>{t("admin.deletions.requestedOn", { date: dateMedium(p.deletionRequestedAt, locale) })}</Chip> : null}
      </div>

      <div className="adm-detail">
        <div className="adm-detail__main">
          <Section id="profiel" title={t("zzp.profile.details")}>
            {p.email ? (
              <p className="muted">
                {t("login.email")}: {p.email}
              </p>
            ) : null}
            <ZzpProfileForm
              locale={locale}
              action={updateZzpProfileAction}
              initial={{ id: p.id, name: p.name, phone: p.phone, kvkNumber: p.kvkNumber, ownRateCents: p.ownRateCents, functions: p.functions }}
            />
          </Section>

          <Section id="plaatsingen" title={t("admin.zzp.history")}>
            {placements.length ? (
              <div className="adm-strips">
                {placements.map((s) => (
                  <AdminStrip key={s.id} shift={s} locale={locale} thresholdCents={threshold} showDate compact />
                ))}
              </div>
            ) : (
              <EmptyState title={t("admin.zzp.history.empty")} />
            )}
          </Section>
        </div>

        <div className="adm-detail__side">
          <Section id="controles" title={t("admin.zzp.checks.title")}>
            <p className="muted">{t("admin.zzp.checks.lead")}</p>
            <ZzpChecksForm
              locale={locale}
              action={updateZzpChecksAction}
              id={p.id}
              today={todayInAmsterdam(now())}
              initial={{
                bigNumber: p.checks.bigNumber,
                bigResult: p.checks.bigResult,
                bigCheckedAt: p.checks.bigCheckedAt,
                bigCheckedByName: bigBy,
                vogSeenAt: p.checks.vogSeenAt,
                vogIssueDate: p.checks.vogIssueDate,
                vogCheckedByName: vogBy,
                kvkCheckedAt: p.checks.kvkCheckedAt,
                wtzaCheckedAt: p.checks.wtzaCheckedAt,
                diplomaCheckedAt: p.checks.diplomaCheckedAt,
              }}
            />
          </Section>

          {user && !isSelf ? (
            <Section id="account" title={t("admin.accounts.title")}>
              {user.active ? (
                <ConfirmButton
                  action={deactivateAction}
                  values={{ userId: user.id }}
                  trigger={t("admin.accounts.deactivate.button")}
                  title={t("admin.accounts.deactivate.title", { name: user.name })}
                  body={<p>{t("admin.accounts.deactivate.body", { name: user.name })}</p>}
                  confirmLabel={t("admin.accounts.deactivate.button")}
                  backLabel={t("common.back")}
                  pendingLabel={t("common.saving")}
                />
              ) : (
                <ActionButton action={reactivateAction} values={{ userId: user.id }} label={t("admin.accounts.reactivate")} pendingLabel={t("common.saving")} />
              )}
              <p className="muted adm-small">
                <Link href={`/beheer/accounts?tab=${user.active ? (user.invited ? "invited" : "active") : "inactive"}&q=${encodeURIComponent(user.email)}`}>{t("admin.zzp.toAccount")}</Link>
              </p>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

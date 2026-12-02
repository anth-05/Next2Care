import Link from "next/link";
import { LiveRefresh } from "@/components/shell";
import { AvailabilityCalendar, type CalendarDay } from "@/components/zzp/AvailabilityCalendar";
import { Icon } from "@/components/zzp/icons";
import { getT } from "@/i18n";
import { addDays, mondayOf } from "@/server/rules";
import { getZzpProfile, listMyOpdrachten } from "@/server/services";
import { requireUser } from "@/server/session";
import { today as todayStr } from "../_lib/context";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t("zzp.avail.title")} · ${t("common.appName")}` };
}

/** Optional "niet beschikbaar" days over 5 weeks (B-DBA-4). Days with an own placement are locked, with the reason. */
export default async function AvailabilityPage() {
  const actor = await requireUser("zzp");
  const t = await getT();
  const [profile, mine] = await Promise.all([getZzpProfile(actor), listMyOpdrachten(actor, { scope: "upcoming" })]);
  const today = todayStr();
  const placedDates = new Set(mine.filter((s) => s.status === "placed").map((s) => s.date));
  const start = mondayOf(today);
  const weeks: CalendarDay[][] = Array.from({ length: 5 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d);
      return { date, past: date < today, placed: placedDates.has(date) };
    }),
  );

  return (
    <div className="zwrap zwrap--avail">
      <LiveRefresh />
      <Link className="zback" href="/zzp">
        <Icon name="chevron-left" size={20} />
        {t("zzp.back.mine")}
      </Link>
      <header className="zhead">
        <p className="eyebrow">{t("header.role.zzp")}</p>
        <h1>{t("zzp.avail.title")}</h1>
      </header>
      <div className="zavail">
        <div className="zavail__text">
          <p className="zsection__lead">{t("zzp.avail.lead")}</p>
          <p className="zavail__how">{t("zzp.avail.howto")}</p>
        </div>
        <AvailabilityCalendar weeks={weeks} unavailable={profile.unavailable} today={today} />
      </div>
    </div>
  );
}

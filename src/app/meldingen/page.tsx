import "@/styles/shared.css";
import type { Metadata } from "next";
import { amsterdamDate, amsterdamTime, dayLong } from "@/components/planner/format";
import { Icon } from "@/components/planner/icons";
import { notificationHref, notificationIcon, notificationText } from "@/components/planner/notifications";
import { LiveRefresh } from "@/components/shell";
import { EmptyState } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { listNotifications, type NotificationDTO } from "@/server/services";
import { requireUser } from "@/server/session";
import { openNotificationAction } from "./actions";
import { MarkAllReadButton } from "./MarkAllReadButton";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("shared.meta.title", { page: t("notifications.title") }) };
}

/** /meldingen: all own notifications, day-grouped, unread highlighted, deep link per role. */
export default async function NotificationsPage() {
  const actor = await requireUser();
  const t = await getT();
  const locale = await getLocale();
  const { items, unread } = await listNotifications(actor, { limit: 200 });

  const days = new Map<string, NotificationDTO[]>();
  for (const n of items) {
    const d = amsterdamDate(n.createdAt);
    days.set(d, [...(days.get(d) ?? []), n]);
  }

  return (
    <div className="wrap sh-narrow">
      <LiveRefresh />
      <header className="sh-head">
        <div>
          <h1>{t("notifications.title")}</h1>
          <p className="muted" aria-live="polite">
            {unread ? t("header.bell.unread", { count: unread }) : t("shared.notifications.allRead")}
          </p>
        </div>
        {unread ? <MarkAllReadButton label={t("notifications.markAll")} pendingLabel={t("common.saving")} doneLabel={t("toast.allRead")} /> : null}
      </header>

      {items.length === 0 ? (
        <EmptyState title={t("notifications.empty")} />
      ) : (
        [...days.entries()].map(([day, list]) => (
          <section key={day} className="sh-day" aria-labelledby={`nd-${day}`}>
            <h2 id={`nd-${day}`} className="sh-day__h">
              {dayLong(day, locale)}
            </h2>
            <ul className="notes">
              {list.map((n) => {
                const text = notificationText(t, locale, n);
                return (
                  <li key={n.id} className={["note", !n.read && "note--unread"].filter(Boolean).join(" ")}>
                    <form action={openNotificationAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="href" value={notificationHref(actor.role, n)} />
                      <button type="submit" className="note__btn">
                        <span className="note__icon">
                          <Icon name={notificationIcon(n.type)} size={20} />
                        </span>
                        <span className="note__text">
                          {!n.read ? <span className="note__new">{t("shared.notifications.new")}</span> : null}
                          {!n.read ? <span className="sr-only">: </span> : null}
                          {text}
                        </span>
                        <time className="note__time mono" dateTime={n.createdAt}>
                          {amsterdamTime(n.createdAt)}
                        </time>
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

import { headings, Markdown, slug } from "@/components/legal/Markdown";
import { PRIVACY_NL } from "@/content/privacy.nl";
import { getLocale, getT } from "@/i18n";
import { SESSION_COOKIE, LANG_COOKIE } from "@/lib/constants";

export const dynamic = "force-dynamic";

/** Privacy statement (B-PAGE-1) with the cookie section (B-PAGE-3). Public. Concept until the lawyer approves. */
export default async function PrivacyPage() {
  const t = await getT();
  const locale = await getLocale();
  const cookies = (
    <>
      <p>{t("privacy.cookies.body")}</p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">{t("privacy.cookies.col.name")}</th>
              <th scope="col">{t("privacy.cookies.col.purpose")}</th>
              <th scope="col">{t("privacy.cookies.col.lifetime")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="mono">{SESSION_COOKIE}</td>
              <td>{t("privacy.cookies.session.purpose")}</td>
              <td>{t("privacy.cookies.session.lifetime")}</td>
            </tr>
            <tr>
              <td className="mono">{LANG_COOKIE}</td>
              <td>{t("privacy.cookies.lang.purpose")}</td>
              <td>{t("privacy.cookies.lang.lifetime")}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>{t("privacy.cookies.none")}</p>
    </>
  );
  return (
    <div className="wrap">
      <article className="reading legal" lang="nl">
        <div className="alert alert--concept" role="note">
          {t("legal.concept")}
        </div>
        {locale === "en" ? (
          <p className="alert alert--info" lang="en" style={{ marginTop: 12 }}>
            {t("legal.dutchOnly")}
          </p>
        ) : null}
        <details className="legal-toc">
          <summary>{t("privacy.toc")}</summary>
          <ul>
            {headings(PRIVACY_NL).map((h) => (
              <li key={h}>
                <a href={`#${slug(h)}`}>{h}</a>
              </li>
            ))}
          </ul>
        </details>
        <Markdown source={PRIVACY_NL} renderSection={(h) => (h.startsWith("7.") ? cookies : undefined)} />
      </article>
    </div>
  );
}

import Link from "next/link";
import { getT } from "@/i18n";

/** Navy footer band with colophon (B-PAGE-4), legal links and "Aangedreven door Branch". */
export async function Footer() {
  const t = await getT();
  const email = "info@next2care.nl";
  const [before, after = ""] = t("footer.colophon").split(email);
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <p style={{ margin: 0 }}>
          {before}
          <a href={`mailto:${email}`}>{email}</a>
          {after}
        </p>
        <nav className="site-footer__links" aria-label={t("footer.privacy") + " / " + t("footer.terms")}>
          <Link href="/privacy">{t("footer.privacy")}</Link>
          <Link href="/voorwaarden">{t("footer.terms")}</Link>
        </nav>
        <a className="site-footer__power site-footer__muted" href="https://branch.nu" target="_blank" rel="noopener">
          {t("footer.poweredBy")}
          <span className="sr-only"> {t("a11y.externalLink")}</span>
        </a>
      </div>
    </footer>
  );
}

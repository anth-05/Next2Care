import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/ui.css";
import "@/styles/shell.css";
import type { Metadata, Viewport } from "next";
import { BackToTop, Footer, Header } from "@/components/shell";
import { ToastProvider } from "@/components/ui";
import { getLocale, getT } from "@/i18n";
import { Institution } from "@/models";
import { scheduleMaintenance } from "@/server/maintenance";
import { getCurrentUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("meta.title"),
    description: t("meta.description"),
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "strict-origin-when-cross-origin",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F1322",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const t = await getT();
  const actor = await getCurrentUser().catch(() => null);
  scheduleMaintenance();
  const institutionName =
    actor?.role === "planner" && actor.institutionId
      ? ((await Institution.findById(actor.institutionId, { name: 1 }).lean().catch(() => null))?.name ?? null)
      : null;
  return (
    <html lang={locale}>
      <body>
        <a className="skip-link" href="#main">
          {t("common.skipLink")}
        </a>
        <ToastProvider>
          <Header actor={actor} institutionName={institutionName} />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <BackToTop label={t("common.backToTop")} />
        </ToastProvider>
      </body>
    </html>
  );
}

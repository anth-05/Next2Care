"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "@/lib/constants";
import { translator, type Translator } from "@/i18n/messages";

const LocaleContext = createContext<Locale>("nl");

/** Passes the request locale to the zzp client components (set once in src/app/zzp/layout.tsx). */
export function ZzpLocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Client-side `t()` for the zzp screens (ARCHITECTURE: translator(locale) with the locale passed down). */
export function useT(): Translator {
  const locale = useLocale();
  return useMemo(() => translator(locale), [locale]);
}

"use client";

import { createContext, useCallback, useContext } from "react";
import { translate, type Audience, type Dictionary, type Locale } from "@/lib/i18n";

const Ctx = createContext<{ locale: Locale; dict: Dictionary | null; audience: Audience }>({ locale: "en", dict: null, audience: "tech" });

/** The server picks the locale (and the reading mode) from cookies and only sends the Arabic dictionary to Arabic visitors. */
export function LocaleProvider({ locale, dict, audience, children }: { locale: Locale; dict: Dictionary | null; audience: Audience; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, dict, audience }}>{children}</Ctx.Provider>;
}

export const useLocale = () => useContext(Ctx).locale;
/** The reading mode the server rendered with, so hydration matches it. */
export const useServerAudience = () => useContext(Ctx).audience;

export function useT() {
  const { dict } = useContext(Ctx);
  return useCallback((s: string) => translate(dict, s), [dict]);
}

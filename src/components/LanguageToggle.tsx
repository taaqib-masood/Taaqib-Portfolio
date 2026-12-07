"use client";

import { useEffect } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { LOCALE_COOKIE } from "@/lib/i18n";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll";

/** Switches between English and the hand-written Arabic version (server-rendered, right-to-left). */
export function LanguageToggle() {
  const locale = useLocale();
  const hidden = useHideOnScroll(); // from sm up; on phones it lives in its own header bar

  // Clear the cookie left by the old Google Translate widget, which fought React for the DOM.
  useEffect(() => {
    if (document.cookie.includes("googtrans=")) {
      document.cookie = "googtrans=; path=/; max-age=0";
      document.cookie = `googtrans=; path=/; domain=${window.location.hostname}; max-age=0`;
    }
  }, []);

  const toggle = () => {
    const next = locale === "ar" ? "en" : "ar";
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    window.location.reload();
  };

  return (
    <button
      id="language-toggle"
      onClick={toggle}
      lang={locale === "ar" ? "en" : "ar"}
      aria-label={locale === "ar" ? "[ EN ] Switch to English" : "[ عربي ] التبديل إلى العربية"}
      className={`fixed top-4 end-4 sm:top-[var(--portfolio-controls-top,1.5rem)] sm:end-6 z-50 bg-[#000000] text-[#ffffff] border border-[#ffffff] px-3 py-1.5 max-sm:min-h-10 text-[10px] font-bold uppercase tracking-widest hover:bg-[#ffffff] hover:text-[#000000] transition-[transform,opacity,color,background-color] duration-200 motion-reduce:transition-none focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:pointer-events-auto ${hidden ? "sm:-translate-y-[200%] sm:opacity-0 sm:pointer-events-none" : ""}`}
    >
      {locale === "ar" ? "[ EN ]" : "[ عربي ]"}
    </button>
  );
}

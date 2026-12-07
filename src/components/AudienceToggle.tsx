"use client";

import { setAudience, useAudience } from "@/lib/audience";
import { useT } from "@/components/LocaleProvider";
import { useHideOnScroll } from "@/lib/use-hide-on-scroll";

/** Switches every project description between engineer detail and plain business outcomes. */
export function AudienceToggle() {
  const t = useT();
  const audience = useAudience();
  const hidden = useHideOnScroll(); // it floats over content at every width, so it steps aside on the way down
  return (
    <div
      role="group"
      aria-label={t("Reading mode")}
      className={`fixed top-[80px] end-4 sm:top-[var(--portfolio-controls-top,1.5rem)] sm:end-[116px] z-50 flex border border-[#ffffff] bg-[#000000] text-[10px] font-bold uppercase tracking-widest transition-[transform,opacity] duration-200 motion-reduce:transition-none focus-within:translate-y-0 focus-within:opacity-100 focus-within:pointer-events-auto ${hidden ? "-translate-y-[200%] opacity-0 pointer-events-none" : ""}`}
    >
      {(["tech", "plain"] as const).map((mode) => (
        <button
          key={mode}
          onClick={() => setAudience(mode)}
          aria-pressed={audience === mode}
          className={`px-3 py-1.5 max-sm:min-h-10 transition-colors ${audience === mode ? "bg-[#ffffff] text-[#000000]" : "text-[#ffffff] hover:bg-[#ffffff]/15"}`}
        >
          {t(mode === "tech" ? "Technical" : "Plain English")}
        </button>
      ))}
    </div>
  );
}

"use client";

import { useAudience } from "@/lib/audience";
import { useT } from "@/components/LocaleProvider";

/** Shows `tech` or `plain` by the reading mode. The server renders both; this only picks (from the cookie on first paint). */
export function ForAudience({ tech, plain }: { tech: React.ReactNode; plain: React.ReactNode }) {
  return <>{useAudience() === "plain" ? plain : tech}</>;
}

/** Engineering detail: open in Technical mode, one click away in Plain English. */
export function TechDetails({ children }: { children: React.ReactNode }) {
  const audience = useAudience(), t = useT();
  return (
    <details key={audience} open={audience === "tech"}>
      <summary className={`${audience === "tech" ? "sr-only" : ""} cursor-pointer border-b border-border p-6 md:p-8 font-mono text-[11px] uppercase tracking-[0.16em] text-on-surface-variant hover:text-foreground`}>
        {t("Technical details")}
      </summary>
      {children}
    </details>
  );
}

"use client";

import { useRef } from "react";
import type { getToolTelemetry } from "@/lib/agent-telemetry";
import { useT } from "@/components/LocaleProvider";

type Tool = ReturnType<typeof getToolTelemetry>[number];
type Timing = { start: number; firstText: number | null; end: number | null };
const DONE = new Set(["complete", "failed", "interrupted"]);
const IDLE_ROWS = ["POST /api/chat/stream", "▸ tool calls", "stream"];

/**
 * Live span waterfall for the latest request: request → tool calls → first text → stream.
 * Tool spans are browser-observed (first seen → settled), the same clock as the status bar.
 * Before the first request it shows the empty pipeline.
 */
export function AgentTrace({ timing, tools, isLoading }: { timing: Timing; tools: Tool[]; isLoading: boolean }) {
  const t = useT();
  const spans = useRef<{ start: number; map: Map<string, { from: number; to: number | null }> }>({ start: 0, map: new Map() });
  if (spans.current.start !== timing.start) spans.current = { start: timing.start, map: new Map() };

  const header = "flex justify-between gap-3 text-surface/50 mb-2";
  const grid = "grid grid-cols-[minmax(0,170px)_1fr_52px] items-center gap-3";

  if (!timing.start) {
    return (
      <div aria-label="Request trace" className="font-mono text-[11px] uppercase tracking-wider">
        <div className={header}><span>{t("Trace · idle")}</span></div>
        <ul className="space-y-1.5">
          {IDLE_ROWS.map((label) => (
            <li key={label} className={grid}>
              <span dir="ltr" className="truncate text-start text-surface/40">{label}</span>
              <span className="h-2.5 border-x border-surface/15" />
              <span className="text-end text-surface/30">--</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 normal-case tracking-normal text-surface/50">{t("Ask something to watch the trace.")}</p>
      </div>
    );
  }

  const now = performance.now() - timing.start;
  for (const tool of tools) {
    const s = spans.current.map.get(tool.id) ?? { from: now, to: null };
    if (s.to === null && DONE.has(tool.state)) s.to = now;
    spans.current.map.set(tool.id, s);
  }

  const end = timing.end !== null ? timing.end - timing.start : now;
  const total = Math.max(end, 1);
  const firstText = timing.firstText === null ? null : timing.firstText - timing.start;
  const pct = (ms: number) => `${Math.min(100, (ms / total) * 100)}%`;

  const rows = [
    { key: "request", label: "POST /api/chat/stream", from: 0, to: end, tone: "bg-surface" },
    ...tools.map((tool) => {
      const s = spans.current.map.get(tool.id)!;
      return {
        key: tool.id,
        label: `▸ ${tool.name}()`,
        from: s.from,
        to: s.to ?? end,
        tone: tool.state === "failed" ? "bg-destructive" : s.to === null ? "bg-primary animate-pulse" : "bg-surface/50",
      };
    }),
    ...(firstText !== null ? [{ key: "stream", label: "stream", from: firstText, to: end, tone: "bg-primary" }] : []),
  ];

  return (
    <div aria-label="Request trace" className="font-mono text-[11px] uppercase tracking-wider">
      <div className={header}>
        <span>{isLoading ? t("Trace · live") : t("Trace · last request")}</span>
        <span>{firstText !== null ? `${t("first text")} ${Math.round(firstText)}ms · ` : ""}{(end / 1000).toFixed(2)}s</span>
      </div>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.key} className={grid}>
            <span dir="ltr" className="truncate text-start text-surface/80">{r.label}</span>
            <span className="relative h-2.5 border-x border-surface/15">
              <span className={`absolute inset-y-0 ${r.tone}`} style={{ left: pct(r.from), width: `max(3px, ${pct(r.to - r.from)})` }} />
              {firstText !== null && <span className="absolute -inset-y-1 w-px bg-primary" style={{ left: pct(firstText) }} />}
            </span>
            <span dir="ltr" className="text-end text-surface/60">{Math.round(r.to - r.from)}ms</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

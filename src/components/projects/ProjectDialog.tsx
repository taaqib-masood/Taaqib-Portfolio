"use client";

// The project modal lives in its own chunk: @base-ui's dialog (~44 KB gzipped) loads on the first
// open (or when the pointer reaches the grid), not with the home page.
import { useEffect, useRef } from "react";
import Link from "next/link";
import { ExternalLink, Terminal, ArrowUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Project } from "@/data/projects";
import { contact } from "@/data/resume";
import { useT } from "@/components/LocaleProvider";

const GithubIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
);

function getMetricTooltip(metric: string): string | null {
  if (metric.includes("gaze-tracking")) return "MediaPipe Face Landmarker + solvePnP head-pose";
  if (metric.includes("multi-face detection")) return "face-api.js with COCO-SSD fallbacks";
  if (metric.includes("security issues")) return "Static analysis via Claude MCP agent cross-referencing Jama specs";
  if (metric.includes("risk rules")) return "Real-time portfolio delta tracking and regime-switching gates";
  if (metric.includes("UAE VAT-compliant payments")) return "Stripe Connect + Square POS API integration";
  return null;
}

export function ProjectDialog({ project, describe, onClose, onAskAgent }: {
  project: Project | null;
  describe: (p: Project) => string;
  onClose: () => void;
  onAskAgent: (title: string) => void;
}) {
  const t = useT();
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!project) return;
    const frame = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [project]);

  return (
    <Dialog open={!!project} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] bg-surface border border-border p-0 rounded-none gap-0 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
        {project && (
          <>
            <div className="p-8 border-b border-border bg-surface">
              <DialogHeader>
                <DialogTitle ref={titleRef} tabIndex={-1} className="text-[32px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] mb-4 text-foreground">
                  {t(project.title)}
                </DialogTitle>
                <DialogDescription className="text-[16px] md:text-[18px] leading-[1.5] text-foreground/80 max-w-2xl">
                  {describe(project)}
                </DialogDescription>
              </DialogHeader>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="p-8 border-b md:border-b-0 md:border-r border-border">
                <h4 className="text-[12px] font-semibold uppercase tracking-[0.02em] mb-6">{t("Key Metrics & Outcomes")}</h4>
                <ul className="space-y-4">
                  {project.metrics.map((metric, i) => {
                    const tooltip = getMetricTooltip(metric);
                    return (
                      <li key={i} className="text-[14px] leading-[1.5] flex items-start gap-3 relative group/tooltip">
                        <span className="w-1.5 h-1.5 bg-foreground mt-1.5 flex-shrink-0" />
                        <span className={tooltip ? "border-b border-dotted border-white cursor-help" : ""}>
                          {t(metric)}
                        </span>
                        {tooltip && (
                          <div className="absolute left-0 bottom-full mb-2 opacity-0 group-hover/tooltip:opacity-100 pointer-events-none bg-black text-white border border-[#ffffff] rounded-none px-3 py-2 z-50 text-[10px] uppercase tracking-wider min-w-[200px] max-w-xs shadow-none">
                            {tooltip}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              
              <div className="p-8 flex flex-col justify-between">
                <div>
                  <h4 className="text-[12px] font-semibold uppercase tracking-[0.02em] mb-6">{t("Tech Stack")}</h4>
                  <div className="flex flex-wrap gap-2 mb-8">
                    {project.stack.map((tech) => (
                      <span key={tech} className="px-3 py-1.5 border border-border text-[12px] uppercase font-semibold tracking-wider bg-surface-container-low">
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="flex flex-col gap-3">
                  <button 
                    className="w-full flex items-center justify-between border border-border bg-primary text-on-primary px-4 py-3 text-[12px] font-semibold uppercase tracking-widest hover:bg-foreground hover:text-surface transition-colors" 
                    onClick={() => project && onAskAgent(project.title)}
                  >
                    <span className="flex items-center gap-2"><Terminal className="h-4 w-4" /> {t("Ask Agent")}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                  <Link
                    href={`/projects/${project.slug}`}
                    className="w-full flex items-center justify-between border border-border bg-foreground text-surface px-4 py-3 text-[12px] font-semibold uppercase tracking-widest hover:bg-primary hover:text-foreground transition-colors"
                  >
                    {t("Full case study")} <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <div className="flex gap-3">
                    {project.repo && (
                      <a href={project.repo} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 border border-border bg-surface px-4 py-3 text-[12px] font-semibold uppercase tracking-widest hover:bg-foreground hover:text-surface transition-colors">
                        <GithubIcon className="h-4 w-4" /> {t("Repo")}
                      </a>
                    )}
                    {project.demo && (
                      <a href={project.demo} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 border border-border bg-surface px-4 py-3 text-[12px] font-semibold uppercase tracking-widest hover:bg-foreground hover:text-surface transition-colors">
                        <ExternalLink className="h-4 w-4" /> {t("Demo")}
                      </a>
                    )}
                    {!project.demo && (
                      <a href={`${contact.whatsapp}?text=${encodeURIComponent(`Hi Taaqib, I saw "${project.title}" on your portfolio. Could I see a demo?`)}`} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 border border-border bg-surface px-4 py-3 text-[12px] font-semibold uppercase tracking-widest hover:bg-foreground hover:text-surface transition-colors">
                        <ExternalLink className="h-4 w-4" /> {t("Request demo")}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

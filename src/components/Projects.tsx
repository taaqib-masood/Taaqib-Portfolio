"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { projects, Project } from "@/data/projects";
import { ParallaxNumber } from "@/components/ParallaxNumber";
import { VerticalLine } from "@/components/VerticalLine";
import { TokenText } from "@/components/TokenText";
import { caseStudies } from "@/data/case-studies";
import { useAudience } from "@/lib/audience";
import { EmbeddingSection, projectYear } from "@/components/projects/EmbeddingSection";
import { ArrowUpRight } from "lucide-react";
import { useT } from "@/components/LocaleProvider";

const categories = ["All", "AI/LLM", "Full-Stack", "ML"];

const loadProjectDialog = () => import("@/components/projects/ProjectDialog");
const ProjectDialog = dynamic(() => loadProjectDialog().then((m) => m.ProjectDialog), { ssr: false });

export function Projects({ onAskAgent, activeSkill }: { onAskAgent?: (title: string) => void, activeSkill?: string | null }) {
  const t = useT();
  const [activeFilter, setActiveFilter] = useState("All");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  // Mounted on the first open and kept afterwards, so closing still animates.
  const [dialogUsed, setDialogUsed] = useState(false);
  const openProject = (p: Project) => { setSelectedProject(p); setDialogUsed(true); };
  const plain = useAudience() === "plain";
  const describe = (p: Project) => t((plain && caseStudies[p.slug]?.plain) || p.blurb);

  const filteredProjects = projects.filter((project) =>
    activeFilter === "All"
      ? true
      : project.categories.includes(activeFilter)
  );

  const handleAgentClick = (title: string) => {
    setSelectedProject(null);
    if (onAskAgent) {
      onAskAgent(title);
    } else {
      const agentEl = document.getElementById("agent");
      agentEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section id="projects" className="max-w-[1440px] mx-auto border-b border-border">
      
      {/* Header & Filters */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 border-b border-border overflow-hidden">
        <ParallaxNumber number="03" />
        <div className="lg:col-span-4 p-6 md:p-8 border-b lg:border-b-0 relative flex items-center">
          <h2 className="text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] relative z-10"><TokenText text="Projects" /></h2>
          <VerticalLine />
        </div>
        <div role="group" aria-label={t("Project filters")} className="lg:col-span-8 p-6 md:p-8 flex flex-wrap gap-4 items-center bg-surface">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setActiveFilter(category)}
              aria-pressed={activeFilter === category}
              className={`min-h-11 px-4 py-2 border border-border text-[12px] font-semibold uppercase tracking-widest transition-colors ${
                activeFilter === category
                  ? "bg-foreground text-surface"
                  : "bg-surface text-foreground hover:bg-surface-container"
              }`}
            >
              {t(category)}
            </button>
          ))}
        </div>
      </div>

      <EmbeddingSection
        projects={projects}
        activeSkill={activeSkill ?? null}
        onAskAgent={handleAgentClick}
      />

      {/* Grid: flat so type stays pixel-sharp; depth only on hover. Wide cards + 2x2 GarageIQ + the 3-wide terminal fill 5 full rows of 4. */}
      <div id="project-grid" className="scroll-mt-16" style={{ perspective: "1200px" }} onPointerEnter={loadProjectDialog} onFocusCapture={loadProjectDialog}>
      <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4" style={{ transformStyle: "preserve-3d" }}>
        <AnimatePresence mode="popLayout">
          {filteredProjects.map((project, idx) => {
            const isFeature = ["b2b-whatsapp-order-agent", "agentic-engine", "garageiq", "ltts-proctoring-portal", "mcp-code-mode-gateway"].includes(project.slug);
            const matchesSkill = activeSkill ? project.stack.includes(activeSkill) : true;
            const isFaded = activeSkill && !matchesSkill;
            
            return (
              <motion.div
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.4, ease: [0.83, 0, 0.17, 1], delay: idx * 0.05 }}
                key={project.slug}
                onClick={() => { if (!isFaded) openProject(project); }}
                style={{ transformStyle: "preserve-3d", willChange: "transform", transition: "transform 0.5s cubic-bezier(0.83, 0, 0.17, 1)" }}
                className={`group cursor-pointer relative border-b md:border-r border-border p-6 md:p-8 flex flex-col justify-between gap-6 md:min-h-[300px] overflow-hidden hover:translate-z-[40px] hover:[transform:translateZ(40px)_rotateX(0deg)_rotateZ(0deg)] ${
                  isFeature ? "md:col-span-2" : "col-span-1"
                } ${project.slug === "garageiq" ? "lg:row-span-2 lg:col-span-2" : ""} ${
                  isFaded ? "opacity-20 pointer-events-none" : ""
                } ${activeSkill && matchesSkill ? "border border-[#2e5bff]" : ""}`}
                tabIndex={0}
                role="button"
                aria-haspopup="dialog"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                     e.preventDefault();
                     openProject(project);
                  }
                }}
              >
                {/* Base Layer: Blue Background */}
                <div className="absolute inset-0 bg-[#1d4ed8] z-0" />
                
                {/* Garage Door Layer (White Overlay) */}
                <div 
                  className="absolute inset-0 bg-surface z-10 translate-y-0 group-hover:-translate-y-full"
                  style={{ transition: "transform 0.4s cubic-bezier(0.83, 0, 0.17, 1)" }}
                />
                
                {/* Content Layer */}
                <div className="relative z-20 flex flex-col h-full justify-between pointer-events-none">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.02em] mb-4 text-outline group-hover:text-surface/80 transition-colors duration-400">
                        {t(project.categories[0])}{projectYear(project) ? ` / ${projectYear(project)}` : ""}
                      </p>
                      <h3 className="text-[24px] md:text-[32px] font-bold tracking-[-0.03em] leading-[1.1] mb-6 uppercase text-foreground group-hover:text-surface group-hover:drop-shadow-md transition-colors duration-400">
                        {t(project.title)}
                      </h3>
                    </div>
                    <ArrowUpRight className="h-6 w-6 text-surface opacity-0 -translate-x-4 translate-y-4 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-400 ease-[cubic-bezier(0.83,0,0.17,1)]" />
                  </div>
                  
                  <div>
                    <div className="h-px w-full bg-border group-hover:bg-surface/20 mb-4 transition-colors duration-400" />
                    <p className="text-[14px] leading-[1.5] mb-4 text-outline group-hover:text-surface line-clamp-2 transition-colors duration-400">
                      {describe(project)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {project.stack.slice(0, 3).map((tech) => (
                        <span key={tech} className="px-2 py-1 border border-border group-hover:border-surface/50 text-outline group-hover:text-surface group-hover:bg-surface/10 text-[10px] uppercase font-semibold tracking-wider transition-colors duration-400 backdrop-blur-sm">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
          <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.4, ease: [0.83, 0, 0.17, 1], delay: filteredProjects.length * 0.05 }}
            onClick={() => {
              const agentEl = document.getElementById("agent");
              agentEl?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                document.getElementById("agent")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            className="group cursor-pointer relative border-b md:border-r border-border p-6 md:p-8 flex flex-col justify-between transition-all duration-500 hover:z-10 min-h-[300px] overflow-hidden bg-foreground text-surface col-span-1 md:col-span-2 lg:col-span-3"
          >
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex justify-between items-start">
                <h3 className="text-[32px] md:text-[64px] font-black tracking-[-0.03em] leading-[0.9] mb-6 uppercase drop-shadow-md">
                  {t("AGENT")}<br/>{t("TERMINAL")}
                </h3>
                <ArrowUpRight className="h-6 w-6 text-surface opacity-0 -translate-x-4 translate-y-4 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-300 ease-out" />
              </div>
              <div>
                <div className="h-px w-full bg-surface/20 mb-4" />
                <p className="text-[14px] leading-[1.5] mb-4 text-surface/80 drop-shadow-sm">
                  {t("Ask my AI about any project, decision or role fit. It answers from my real CV.")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 border border-surface/20 text-surface text-[10px] uppercase font-semibold tracking-wider">
                    {t("LIVE")}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
      </div>

      {dialogUsed && (
        <ProjectDialog project={selectedProject} describe={describe} onClose={() => setSelectedProject(null)} onAskAgent={handleAgentClick} />
      )}
    </section>
  );
}

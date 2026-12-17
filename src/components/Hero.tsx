"use client";

import { useLayoutEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { motion, useScroll } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useWebGLGate } from "@/lib/use-webgl";
import { useAudience } from "@/lib/audience";
import { useT } from "@/components/LocaleProvider";
import { contact } from "@/data/resume";

// three.js stays out of the initial bundle; it loads only once the hero mounts on a WebGL device.
const Globe3D = dynamic(() => import("@/components/hero/Globe3D"), { ssr: false });

// The globe canvas hangs above the data row. It is only shown beside the photo (lg+), and the whole
// canvas must start below the buttons, so the data row is pushed down by exactly what that takes.
const GLOBE_MEDIA = "(min-width: 1024px)";
const GLOBE_HEIGHT = 380;
const GLOBE_GAP = 16;

export function Hero() {
const t = useT();
const containerRef = useRef<HTMLElement>(null);
const globeRef = useRef<HTMLDivElement>(null);
const gridRef = useRef<HTMLDivElement>(null);
const textRef = useRef<HTMLDivElement>(null);
const ctaRef = useRef<HTMLDivElement>(null);
const rowRef = useRef<HTMLDivElement>(null);
const { supported, inView, animate } = useWebGLGate(globeRef, GLOBE_MEDIA);

  // Measured, not guessed: text height changes with fonts, Arabic wrapping and zoom, photo height with width.
  // Observing the grid and the text column (never the row itself) keeps this out of a resize loop.
  useLayoutEffect(() => {
    const grid = gridRef.current, text = textRef.current, cta = ctaRef.current, row = rowRef.current;
    if (!grid || !text || !cta || !row) return;
    const lg = window.matchMedia(GLOBE_MEDIA);
    const fit = () => {
      row.style.marginTop = "";
      if (!lg.matches) return;
      const room = row.getBoundingClientRect().top - cta.getBoundingClientRect().bottom;
      const base = parseFloat(getComputedStyle(row).marginTop);
      row.style.marginTop = `${Math.max(24, base + GLOBE_HEIGHT + GLOBE_GAP - room)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(grid);
    ro.observe(text);
    lg.addEventListener("change", fit);
    return () => { ro.disconnect(); lg.removeEventListener("change", fit); };
  }, []);
  const plain = useAudience() === "plain";
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end start"] });

  const handleAgentClick = () => {
    const agentEl = document.getElementById("agent");
    agentEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section ref={containerRef} id="hero" className="relative min-h-screen pt-20 sm:pt-24 px-6 md:px-16 flex flex-col justify-between max-w-[1440px] mx-auto border-b border-border overflow-hidden">
      
      {/* Massive Typography & Photo Grid */}
      <div ref={gridRef} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 mt-6 sm:mt-12 lg:mt-16">
        {/* CSS entrance, not framer: the name and photo are the LCP, so they must not wait for hydration. */}
        <div ref={textRef} className="lg:col-span-7 flex flex-col justify-center lg:justify-start relative z-10 animate-in fade-in slide-in-from-bottom-5 duration-500 motion-reduce:animate-none">
          <h1 lang="en" className="text-[clamp(36px,10.5vw,172px)] font-black leading-[0.9] tracking-[-0.05em] text-foreground uppercase whitespace-nowrap">
            TAAQIB
            <br />
            MASOOD
          </h1>
          {/* Who and why, before any scrolling: the title plus one number that proves it. */}
          <p className="mt-5 max-w-[34ch] text-[18px] md:text-[24px] font-semibold leading-[1.25] tracking-[-0.01em]">
            {t("Forward Deployed Engineer · AI agents that hold up in production")}
          </p>
          <p className="mt-3 font-mono text-[11px] md:text-[12px] uppercase tracking-[0.14em] text-on-surface-variant">
            {t("WhatsApp order agent: ~67% → ~96% correct in internal tests")}
          </p>
          <div ref={ctaRef} className="mt-6 flex flex-wrap gap-2.5">
            <Link href="#experience" className="inline-flex min-h-12 items-center justify-center bg-foreground px-4 text-[11px] font-bold uppercase tracking-widest text-background hover:bg-primary hover:text-foreground transition-colors">{t("See my work")}</Link>
            <Link href="#services" className="inline-flex min-h-12 items-center justify-center border border-border bg-surface px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors">{t("For businesses")}</Link>
            <a href={contact.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-1.5 border border-border bg-surface px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors">
              LinkedIn <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </a>
            <a href="/taaqib-masood-cv.pdf" download className="inline-flex min-h-12 items-center justify-center border border-border bg-surface px-4 text-[11px] font-bold uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors">{t("Download CV")}</a>
          </div>
        </div>

        <div className="lg:col-span-5 flex justify-start lg:justify-end items-end lg:items-start w-full">
          <div className="relative w-full aspect-[4/5] border border-border bg-surface-container overflow-hidden animate-in fade-in zoom-in-95 duration-700 motion-reduce:animate-none">
            <div style={{ width: "100%", height: "100%" }} className="relative">
              <Image
                src="/taaqib-photo.jpg"
                alt="Taaqib Masood"
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) calc(100vw - 3rem), (max-width: 1200px) 42vw, 560px"
                className="object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Structural Data Blocks */}
      <div ref={rowRef} className="relative mt-10 md:mt-24 lg:mt-56">
      {/* Globe rises from the data row's top rule (the horizon), left of the photo column, below the buttons. */}
          <div ref={globeRef} className="absolute bottom-full start-0 w-full lg:w-[56%]" style={{ height: GLOBE_HEIGHT }}>
            {supported && inView && (
              <Globe3D progress={scrollYProgress} animate={animate} />
            )}
          </div>
      <div className="relative z-10 bg-background grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-border">
        <h2 className="sr-only">{t("Portfolio snapshot")}</h2>
        
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px" }}
          transition={{ duration: 0.5, delay: 0.2, ease: [0.83, 0, 0.17, 1] }}
          className="p-6 md:p-8 border-b md:border-b-0 md:border-r border-border"
        >
          <h3 className="text-[14px] font-bold text-foreground uppercase tracking-[0.05em] mb-4">{t("POSITION")}</h3>
          <p className="text-[16px] md:text-[18px] leading-[1.5] tracking-[-0.01em]">
            {t("Forward Deployed Engineer")}
            <br />
            {t("@ Buckle Consult")}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px" }}
          transition={{ duration: 0.5, delay: 0.3, ease: [0.83, 0, 0.17, 1] }}
          className="p-6 md:p-8 border-b md:border-b-0 lg:border-r border-border"
        >
          <h3 className="text-[14px] font-bold text-foreground uppercase tracking-[0.05em] mb-4">{t("DEFINITION")}</h3>
          <p className="text-[16px] md:text-[18px] leading-[1.5] tracking-[-0.01em]">
            {plain
              ? t("I build software where AI does real work: taking orders, answering customers, booking patients.")
              : t("The model writes short replies; deterministic tools handle lookups, matching and business rules.")}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px" }}
          transition={{ duration: 0.5, delay: 0.4, ease: [0.83, 0, 0.17, 1] }}
          className="p-6 md:p-8 border-b md:border-b-0 md:border-r border-border"
        >
          <h3 className="text-[14px] font-bold text-foreground uppercase tracking-[0.05em] mb-4">{t("FOCUS")}</h3>
          <p className="text-[16px] md:text-[18px] leading-[1.5] tracking-[-0.01em]">
            {plain
              ? t("AI agents that take WhatsApp orders, answer customers and book patients, with staff signing off on every order.")
              : t("Agents, tool routing, MCP and voice AI. Python & TypeScript.")}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px" }}
          transition={{ duration: 0.5, delay: 0.5, ease: [0.83, 0, 0.17, 1] }}
          className="p-6 md:p-8 flex flex-col justify-between"
        >
          <h3 className="text-[14px] font-bold text-foreground uppercase tracking-[0.05em] mb-4">{t("STATUS")}</h3>
          <p className="text-[16px] md:text-[18px] leading-[1.5] tracking-[-0.01em] mb-8">
            {t("Based in Dubai.")}
            <br />
            {t("Open to AI Engineer & FDE roles.")}
          </p>
          <div className="flex flex-col gap-3 w-full">
            {/* The headline CTA: recruiters can interview the AI proxy right now, no scheduling. */}
            <button
              onClick={handleAgentClick}
              className="group flex items-center justify-between gap-4 border-2 border-[#ffffff] bg-[#ffffff] px-6 py-4 text-start text-[#000000] transition-all hover:bg-primary hover:border-primary hover:text-[#ffffff] w-full"
            >
              <span>
                <span className="block text-[14px] font-bold uppercase tracking-widest">{t("Interview my AI instead")}</span>
                <span className="mt-1 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] opacity-70">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-emerald-500 animate-pulse" />
                  {t("Live agent · answers as me, 24/7")}
                </span>
              </span>
              <ArrowUpRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 rtl:-scale-x-100" />
            </button>
          </div>
        </motion.div>

      </div>
      </div>

    </section>
  );
}

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { experience, education, certifications, spokenLanguages } from "@/data/resume";
import { ParallaxNumber } from "@/components/ParallaxNumber";
import { VerticalLine } from "@/components/VerticalLine";
import { TokenText } from "@/components/TokenText";
import { useT } from "@/components/LocaleProvider";

// Phones get the first few bullets per role; the rest are one tap away (the page is long on a phone).
const SHOWN = 3;

export function Experience() {
  const t = useT();
  const [open, setOpen] = useState<Set<number>>(new Set());
  return (
    <section id="experience" className="max-w-[1440px] mx-auto border-b border-border">
      
      {/* Experience Header */}
      <div className="relative border-b border-border p-6 md:p-8 overflow-hidden">
        <ParallaxNumber number="02" />
        <h2 className="text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] relative z-10"><TokenText text="Experience" /></h2>
      </div>

      {/* Experience list: every role readable at once, at every width */}
      <div>
        {experience.map((exp, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.3, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 border-b border-border"
          >
            <div className="lg:col-span-4 p-6 md:p-8 border-b lg:border-b-0 relative">
              <h3 className="text-[18px] md:text-[24px] font-bold uppercase tracking-[-0.01em] leading-[1.2] mb-2">{t(exp.role)}</h3>
              <p className="text-[16px] font-semibold text-outline uppercase tracking-[0.02em] mb-4">{t(exp.company)}</p>
              <div className="flex justify-between text-[12px] uppercase font-semibold tracking-widest text-outline">
                <span>{t(exp.period)}</span>
                <span>{t(exp.location)}</span>
              </div>
              <VerticalLine />
            </div>
            <div className="lg:col-span-8 p-6 md:p-8 flex flex-col justify-center">
              <ul className="space-y-4">
                {exp.bullets.map((bullet, i) => (
                  <li key={i} className={`items-start gap-4 text-[16px] leading-[1.6] flex ${i >= SHOWN && !open.has(idx) ? "max-md:hidden" : ""}`}>
                    <span className="w-2 h-2 bg-foreground mt-2 flex-shrink-0" />
                    <span>{t(bullet)}</span>
                  </li>
                ))}
              </ul>
              {exp.bullets.length > SHOWN && !open.has(idx) && (
                <button
                  onClick={() => setOpen(new Set(open).add(idx))}
                  className="md:hidden mt-6 self-start border border-border px-4 min-h-11 text-[12px] font-bold uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors"
                >
                  {t("Show all")} ({exp.bullets.length})
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Education Header */}
      <div className="border-b border-border p-6 md:p-8 bg-surface-container-low">
        <h2 className="text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1]"><TokenText text="Education" /></h2>
      </div>

      {/* Education List */}
      <div>
        {education.map((edu, idx) => (
          <motion.div
            key={`edu-${idx}`}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.3, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 border-b border-border"
          >
            <div className="lg:col-span-4 p-6 md:p-8 border-b lg:border-b-0 relative">
              <h3 className="text-[18px] md:text-[24px] font-bold uppercase tracking-[-0.01em] leading-[1.2] mb-2">{t(edu.institution)}</h3>
              <VerticalLine />
            </div>
            <div className="lg:col-span-8 p-6 md:p-8">
              <p className="text-[16px] font-semibold uppercase tracking-[0.02em] mb-2">{t(edu.degree)}</p>
              <p className="text-[14px] leading-[1.5] text-outline">{t(edu.detail)}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Footer Info */}
      <div className="grid grid-cols-1 md:grid-cols-2">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="p-6 md:p-8 border-b md:border-b-0 relative"
        >
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.02em] mb-6 border-b border-border pb-4">{t("Certifications")}</h3>
          <ul className="space-y-4">
            {certifications.map((cert, i) => (
              <li key={i} className="text-[14px] leading-[1.5] uppercase font-semibold">
                {t(cert)}
              </li>
            ))}
          </ul>
          <VerticalLine />
        </motion.div>
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="p-6 md:p-8"
        >
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.02em] mb-6 border-b border-border pb-4">{t("Languages")}</h3>
          <p className="text-[16px] leading-[1.6]">
            {t(spokenLanguages)}
          </p>
        </motion.div>
      </div>

    </section>
  );
}

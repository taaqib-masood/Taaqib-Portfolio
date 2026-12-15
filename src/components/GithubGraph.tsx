"use client";

import { useEffect, useState, cloneElement } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ParallaxNumber } from "@/components/ParallaxNumber";
import { TokenText } from "@/components/TokenText";
import Link from "next/link";
import { Star, GitFork, Loader2, Calendar, Terminal, ArrowUpRight } from "lucide-react";
import type { Activity as CalendarActivity } from "react-activity-calendar";
import { getGithubFeed } from "@/lib/github-feed";
import type { GithubFeed } from "@/app/api/github/route";
import { useLocale, useT } from "@/components/LocaleProvider";
import { contact } from "@/data/resume";

const ActivityCalendar = dynamic(
  () => import("react-activity-calendar").then((mod) => mod.ActivityCalendar),
  {
    ssr: false,
    loading: () => (
      <div className="h-[140px] flex items-center justify-center">
        <Loader2 className="h-5 w-5 text-outline animate-spin" />
      </div>
    ),
  }
);

const GithubIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
);

interface Repo {
  name: string;
  stargazers_count: number | null; // null until the live feed answers: never show a guessed count
  forks_count: number | null;
  html_url: string;
  stack: string; // curated: GitHub's language detection calls the Next.js repos "HTML"
  description: string;
  category: "AI & Agents" | "Quant & ML" | "Full-Stack" | "Frontend";
  slug: string | null; // the project's case study on this site, when it has one
}

// The public repos behind the projects on this site. Client and employer work lives in private repos.
const FALLBACK_REPOS: Repo[] = [
  {
    name: "smart-hospital-agent",
    stargazers_count: null,
    forks_count: null,
    html_url: "https://github.com/taaqib-masood/smart-hospital-agent",
    stack: "Next.js · TypeScript · Supabase",
    description: "Reva AI: WhatsApp receptionist & clinic management with Next.js 16, Meta Cloud API, and Supabase RLS.",
    category: "AI & Agents",
    slug: "smart-hospital-agent",
  },
  {
    name: "stock-market-forecasting-risk-analytics",
    stargazers_count: null,
    forks_count: null,
    html_url: "https://github.com/taaqib-masood/stock-market-forecasting-risk-analytics",
    stack: "Python · LightGBM · FinBERT",
    description: "Boro: stock forecasting & risk analytics. ARIMA + LightGBM ensemble, FinBERT sentiment, 10+ enforced risk rules.",
    category: "Quant & ML",
    slug: "stock-forecasting-risk",
  },
  {
    name: "garageIQ-landing-page",
    stargazers_count: null,
    forks_count: null,
    html_url: "https://github.com/taaqib-masood/garageIQ-landing-page",
    stack: "HTML · CSS · Vercel",
    description: "GarageIQ's marketing site: a dependency-free static site for the UAE garage-intelligence platform, whose product code is private.",
    category: "Frontend",
    slug: "garageiq",
  },
  {
    name: "salon-booking-saas",
    stargazers_count: null,
    forks_count: null,
    html_url: "https://github.com/taaqib-masood/salon-booking-saas",
    stack: "React · Node.js · PostgreSQL",
    description: "Bilingual UAE Arabic/English appointment booking engine with Stripe/Square and BullMQ WhatsApp alerts.",
    category: "Full-Stack",
    slug: "salon-booking-saas",
  },
  {
    name: "Taaqib-Portfolio",
    stargazers_count: null,
    forks_count: null,
    html_url: "https://github.com/taaqib-masood/Taaqib-Portfolio",
    stack: "Next.js · TypeScript · three.js",
    description: "Swiss brutalist AI portfolio: WebGL scenes, a tool-calling interview agent, and a live GitHub feed.",
    category: "Full-Stack",
    slug: null,
  },
];

export function GithubGraph() {
  const t = useT();
  const locale = useLocale();
  const [repos, setRepos] = useState<Repo[]>(FALLBACK_REPOS);
  const [hoveredDay, setHoveredDay] = useState<CalendarActivity | null>(null);
  const [contributions, setContributions] = useState<GithubFeed["contributions"] | undefined>(undefined);

  useEffect(() => {
    getGithubFeed().then((feed) => {
      // Live stars/forks merged into the curated list; unknown stays null, never invented.
      setRepos(FALLBACK_REPOS.map((repo) => {
        const live = feed.repos?.find((r) => r.name.toLowerCase() === repo.name.toLowerCase());
        return live ? { ...repo, stargazers_count: live.stars, forks_count: live.forks } : repo;
      }));
      setContributions(feed.contributions);
    });
  }, []);

  const activeDays = contributions?.days.filter((d) => d.count > 0).length ?? 0;
  // undefined = still loading; null or empty = the feed failed. A failed feed hides the calendar and its
  // stats entirely (the repo cards below are static), instead of showing "unavailable" or "--".
  const hasCalendar = !!contributions && contributions.days.length > 0;
  const showCalendar = contributions === undefined || hasCalendar;
  const latestContributionDate = contributions?.days.reduce<string | null>(
    (latest, day) => day.count > 0 && (!latest || day.date > latest) ? day.date : latest,
    null
  ) ?? null;

  const handleAskAgentAboutGithub = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("wakeUpAgent", {
          detail: "What open-source and GitHub repositories has Taaqib built? Walk me through his architecture and code quality across AI agents, quant ML, and full-stack systems.",
        })
      );
      document.getElementById("agent")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section id="github" className="max-w-[1440px] mx-auto border-b border-border">
      
      {/* Header */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 border-b border-border overflow-hidden">
        <ParallaxNumber number="06" />
        <div className="lg:col-span-4 p-6 md:p-8 border-b lg:border-b-0 lg:border-r border-border flex flex-col justify-center">
          <h2 className="relative z-10 text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] flex items-center gap-4">
            <GithubIcon className="h-8 md:h-12 w-8 md:w-12 text-foreground" />
            <TokenText text="GitHub" />
          </h2>
        </div>
        <div className="lg:col-span-8 p-6 md:p-8 bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[16px] leading-[1.5] uppercase font-semibold tracking-widest text-on-surface-variant">
              {t(showCalendar ? "Public repositories and a year of commit history." : "Public repositories.")}
            </p>
            {hasCalendar && (
              <p className="text-[12px] font-mono text-on-surface-variant mt-1">
                {t("Hover a day to see its commits.")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleAskAgentAboutGithub}
              className="inline-flex items-center gap-2 px-3 py-1.5 max-sm:min-h-10 border border-primary/50 bg-primary/10 hover:bg-primary hover:text-on-primary text-foreground transition-all text-[11px] font-mono font-bold tracking-wider uppercase cursor-pointer"
            >
              <Terminal className="h-3 w-3" />
              {t("Ask AI Agent")}
            </button>
            {hasCalendar && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 border border-border bg-surface text-[11px] font-mono font-bold tracking-wider uppercase text-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {`${contributions.total.toLocaleString("en-US")} ${t("contributions / yr")}`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Calendar Area */}
      {showCalendar && (<>
      <div className="border-b border-border p-6 md:p-8 overflow-x-auto flex justify-center bg-surface">
        <div className="min-w-fit">
          {!hasCalendar ? (
            <div className="h-[140px] flex items-center justify-center"><Loader2 className="h-5 w-5 text-outline animate-spin" /></div>
          ) : (
            <ActivityCalendar
              data={contributions.days}
              colorScheme="light"
              theme={{ light: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"] }}
              blockSize={14}
              blockMargin={6}
              fontSize={12}
              renderBlock={(block, activity) =>
                cloneElement(block, {
                  onMouseEnter: () => setHoveredDay(activity),
                  onMouseLeave: () => setHoveredDay(null),
                })
              }
              labels={{
                totalCount: t("{{count}} contributions in the last year"),
                months: Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(Date.UTC(2026, m, 1))),
                legend: { less: t("Less"), more: t("More") },
              }}
            />
          )}
        </div>
      </div>

      {/* Stats bar: hover detail or the year's totals */}
      <div className="border-b border-border bg-surface-container-low px-6 py-3 flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono">
        <div className="flex items-center gap-3">
          <Calendar className="h-3.5 w-3.5 text-primary" />
          {hoveredDay ? (
            <span className="text-foreground font-semibold flex items-center gap-2">
              <span className="text-on-surface-variant">{t("DATE:")}</span> {hoveredDay.date}
              <span className="text-outline mx-1">|</span>
              <span className="text-emerald-500 font-bold">{hoveredDay.count} {hoveredDay.count === 1 ? t("contribution") : t("contributions")}</span>
              <span className="text-outline mx-1">|</span>
              <span className="px-1.5 py-0.5 border border-border bg-surface text-[10px] uppercase">
                {hoveredDay.level === 0 ? t("No activity") : `${t("Level")} ${hoveredDay.level}`}
              </span>
            </span>
          ) : (
            <span className="text-on-surface-variant">
              <strong className="text-foreground">{t("LAST 12 MONTHS:")}</strong>{" "}
              {contributions
                ? `${contributions.total.toLocaleString("en-US")} ${t("contributions across")} ${activeDays} ${t("active days. Hover any block to inspect.")}`
                : t("Loading live data from GitHub.")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-on-surface-variant">
          {latestContributionDate && (
            <span>
              <strong className="text-foreground">{t("LATEST ACTIVITY:")}</strong>{" "}
              <time dateTime={latestContributionDate} dir="ltr">{latestContributionDate}</time>
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>{t("FROM GITHUB · UPDATED EVERY 6 HOURS")}</span>
          </span>
        </div>
      </div>
      </>)}

      {/* Repositories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {repos.map((repo, idx) => (
          <motion.div
            key={repo.name}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.25, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
            className={`group relative flex flex-col justify-between border-b border-border p-6 md:p-8 bg-surface hover:bg-foreground hover:text-surface transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-inset ${
              idx % 3 !== 2 ? "lg:border-r" : ""
            } ${
              idx % 2 !== 1 ? "md:border-r lg:border-r-0" : ""
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 border border-border group-hover:border-surface/40 text-outline group-hover:text-surface/80">
                  {t(repo.category)}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-outline group-hover:text-surface transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              {/* The title's link covers the whole card, so the card opens the repo; the case-study link sits above it. */}
              <h3 className="text-[14px] font-bold uppercase tracking-widest mb-3 line-clamp-1 group-hover:text-surface transition-colors">
                <a href={repo.html_url} target="_blank" rel="noopener noreferrer" className="focus-visible:outline-none after:absolute after:inset-0">
                  {repo.name}
                </a>
              </h3>
              <p className="text-[13px] leading-[1.6] text-outline group-hover:text-surface/70 line-clamp-2 mb-6">{t(repo.description)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-bold uppercase tracking-widest text-outline group-hover:text-surface/80">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 bg-foreground group-hover:bg-surface" />
                {repo.stack}
              </span>
              {/* Counts appear once there is something to count. */}
              {!!repo.stargazers_count && (
                <span className="flex items-center gap-2">
                  <Star className="h-3.5 w-3.5" />
                  {repo.stargazers_count}
                </span>
              )}
              {!!repo.forks_count && (
                <span className="flex items-center gap-2">
                  <GitFork className="h-3.5 w-3.5" />
                  {repo.forks_count}
                </span>
              )}
              {repo.slug && (
                <Link href={`/projects/${repo.slug}`} className="relative z-10 ms-auto underline underline-offset-4 decoration-1 hover:text-primary group-hover:text-surface">
                  {t("Case study")}
                </Link>
              )}
            </div>
          </motion.div>
        ))}
        {/* Closes the grid (6 cells: 2 rows of 3, or 3 of 2) and points at everything else. */}
        <a
          href={contact.github}
          target="_blank"
          rel="noopener noreferrer"
          className={`group flex flex-col justify-between gap-6 border-b border-border p-6 md:p-8 bg-surface-container-low hover:bg-foreground hover:text-surface transition-colors ${
            repos.length % 3 !== 2 ? "lg:border-r" : ""
          } ${repos.length % 2 !== 1 ? "md:border-r lg:border-r-0" : ""}`}
        >
          <GithubIcon className="h-6 w-6 text-outline group-hover:text-surface" />
          <span className="flex items-center justify-between gap-3 text-[14px] font-bold uppercase tracking-widest">
            {t("All repositories on GitHub")}
            <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100" />
          </span>
        </a>
      </div>
    </section>
  );
}

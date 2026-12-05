import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

// Live GitHub feed for the portfolio. Cache the response at Vercel's CDN so visitors share
// one upstream call; a partial outage gets a short TTL rather than inheriting the success TTL.
// The CDN keys on the query string, so upstream results also live in Next's data cache (keyed by
// name, not URL): `?n=1`, `?n=2`, ... share one GitHub call per TTL instead of spending GITHUB_TOKEN.
export const dynamic = "force-dynamic";

const USER = "taaqib-masood";
const SUCCESS_CACHE = "public, s-maxage=21600, stale-while-revalidate=3600";
const DEGRADED_CACHE = "public, s-maxage=60, stale-while-revalidate=300";
const FEED_TTL = 21600;
const TRACKED_REPOS = new Set([
  "smart-hospital-agent",
  "atlas-ai",
  "stock-market-forecasting-risk-analytics",
  "predictive-maintenance-industrial-machinery",
  "salon-booking-saas",
  "taaqib-portfolio",
]);

export type GithubFeed = {
  repos: { name: string; stars: number; forks: number; language: string | null }[] | null;
  contributions: { total: number; days: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[] } | null;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json() as Promise<unknown>;
}

async function repos(): Promise<GithubFeed["repos"]> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const data = await getJson(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner`, headers);
  if (!Array.isArray(data)) throw new Error("repos: not an array");
  // Public, non-fork repos only: never leak private repo names even if the token could see them.
  return data
    .filter((r) => r && !r.private && !r.fork && TRACKED_REPOS.has(str(r.name).toLowerCase()))
    .map((r) => ({ name: str(r.name), stars: num(r.stargazers_count), forks: num(r.forks_count), language: r.language ? str(r.language) : null }));
}

const LEVELS: Record<string, 0 | 1 | 2 | 3 | 4> = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// GitHub includes private contribution totals only when this token has read:user and the owner
// shares private contribution counts. This query returns calendar aggregates, never repo names.
// Without a usable token, fall back to the public contribution source.
async function contributionsFromGraphql(token: string): Promise<GithubFeed["contributions"]> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
        totalContributions weeks { contributionDays { date contributionCount contributionLevel } } } } } }`,
      variables: { login: USER },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`graphql → ${res.status}`);
  const cal = (await res.json())?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal || !Array.isArray(cal.weeks)) throw new Error("graphql: no calendar");
  const days = cal.weeks
    .flatMap((w: { contributionDays?: unknown }) => (Array.isArray(w?.contributionDays) ? w.contributionDays : []))
    .filter((d: { date?: unknown }) => typeof d?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .map((d: { date: string; contributionCount?: unknown; contributionLevel?: unknown }) => ({
      date: d.date, count: num(d.contributionCount), level: LEVELS[str(d.contributionLevel)] ?? 0,
    }));
  return { total: num(cal.totalContributions), days };
}

async function contributions(): Promise<GithubFeed["contributions"]> {
  if (process.env.GITHUB_TOKEN) {
    try { return await contributionsFromGraphql(process.env.GITHUB_TOKEN); } catch { /* fall through to the public source */ }
  }
  const data = (await getJson(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`)) as {
    total?: { lastYear?: unknown };
    contributions?: { date?: unknown; count?: unknown; level?: unknown }[];
  };
  if (!Array.isArray(data.contributions)) throw new Error("contributions: not an array");
  const days = data.contributions
    .filter((d) => typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .map((d) => ({ date: d.date as string, count: num(d.count), level: Math.min(4, Math.floor(num(d.level))) as 0 | 1 | 2 | 3 | 4 }));
  return { total: num(data.total?.lastYear) || days.reduce((s, d) => s + d.count, 0), days };
}

// Throws are never cached, so only healthy halves get the six-hour data-cache entry.
const cachedRepos = unstable_cache(repos, ["github-feed-repos"], { revalidate: FEED_TTL });
const cachedContributions = unstable_cache(contributions, ["github-feed-contributions"], { revalidate: FEED_TTL });

export async function GET(req: Request) {
  // Second layer for when the data cache is cold or upstream is failing (failures are not cached).
  if (!(await rateLimit(`github:${getClientIp(req)}`, 60, 60 * 60 * 1000)).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  // Each half fails independently: a contributions outage must not hide repo stats, and vice versa.
  const [r, c] = await Promise.allSettled([cachedRepos(), cachedContributions()]);
  const body: GithubFeed = {
    repos: r.status === "fulfilled" ? r.value : null,
    contributions: c.status === "fulfilled" ? c.value : null,
  };
  const complete = r.status === "fulfilled" && r.value !== null && c.status === "fulfilled" && c.value !== null;
  return NextResponse.json(body, {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": complete ? SUCCESS_CACHE : DEGRADED_CACHE,
    },
  });
}

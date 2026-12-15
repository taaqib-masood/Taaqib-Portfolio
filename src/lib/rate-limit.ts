// Rate limiter for the AI and email routes. Counters live in Upstash Redis (REST API) when
// configured, so every instance shares one count; otherwise in bounded per-instance memory.

type Entry = { count: number; resetAt: number };
type Result = { allowed: boolean; remaining: number; resetAt: number };

const buckets = new Map<string, Entry>();
const MAX_BUCKETS = 10_000; // hard cap so attackers can't balloon memory with spoofed IPs
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function evict(now: number) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, entry] of buckets) {
    if (entry.resetAt < now) buckets.delete(key);
  }
  // Still over cap? Drop oldest-inserted (Map preserves insertion order), never a daily budget.
  let excess = buckets.size - MAX_BUCKETS;
  for (const key of buckets.keys()) {
    if (excess <= 0) break;
    if (key.startsWith("daily:")) continue;
    buckets.delete(key);
    excess--;
  }
}

function memoryCount(key: string, windowMs: number, now: number): Entry {
  evict(now);
  const entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    const fresh = { count: 1, resetAt: now + windowMs };
    buckets.set(key, fresh);
    return fresh;
  }
  entry.count++;
  return entry;
}

// Atomic: increments and (re)sets the expiry in one step, so a counter can never be left without a TTL.
const INCR_SCRIPT = `local c = redis.call('INCR', KEYS[1])
if c == 1 or redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {c, redis.call('PTTL', KEYS[1])}`;

/** Runs commands on Upstash Redis (REST pipeline). Null when unconfigured, unreachable or slow (2s cap). */
export async function redis(commands: (string | number)[][]): Promise<{ result?: unknown; error?: string }[] | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      signal: AbortSignal.timeout(2000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
    });
    return res.ok ? ((await res.json()) as { result?: unknown; error?: string }[]) : null;
  } catch {
    return null;
  }
}

// Fixed-window counter shared by all instances. Null when unconfigured, unreachable or slow.
async function sharedCount(key: string, windowMs: number, now: number): Promise<Entry | null> {
  const reply = (await redis([["EVAL", INCR_SCRIPT, "1", `rl:${key}`, String(windowMs)]]))?.[0];
  const [count, ttl] = Array.isArray(reply?.result) ? reply.result : [];
  if (typeof count !== "number") return null;
  return { count, resetAt: now + (typeof ttl === "number" && ttl > 0 ? ttl : windowMs) };
}

export async function rateLimit(key: string, max: number, windowMs: number): Promise<Result> {
  const now = Date.now();
  // shortcut: a Redis outage falls back to per-instance counts, which is weaker but keeps the site up.
  const { count, resetAt } = (await sharedCount(key, windowMs, now)) ?? memoryCount(key, windowMs, now);
  return { allowed: count <= max, remaining: Math.max(0, max - count), resetAt };
}

/** Per-visitor hourly flood limit: every request counts. */
export const limitHourly = (route: string, req: Request, perHour: number) => rateLimit(`${route}:${getClientIp(req)}`, perHour, HOUR);

/** The daily budgets, for requests that spend (a model call, an email): per visitor, so one visitor can't use up
 *  the day, then for the whole route, so many visitors together can't exceed a known Groq/Resend spend.
 *  `daily` marks a refusal that lasts until tomorrow. Per-visitor keys may be evicted from memory; route ones never. */
export async function limitDaily(route: string, req: Request, perVisitorDay: number, perDay: number): Promise<Result & { daily?: boolean }> {
  const visitor = await rateLimit(`day:${route}:${getClientIp(req)}`, perVisitorDay, DAY);
  if (!visitor.allowed) return { ...visitor, daily: true };
  const global = await rateLimit(`daily:${route}`, perDay, DAY);
  return global.allowed ? visitor : { ...global, daily: true };
}

/** Hourly, then daily, for routes where every request spends. */
export async function limitRoute(route: string, req: Request, limits: { perHour: number; perVisitorDay: number; perDay: number }) {
  const hourly = await limitHourly(route, req, limits.perHour);
  return hourly.allowed ? limitDaily(route, req, limits.perVisitorDay, limits.perDay) : hourly;
}

// IPv6 clients get a whole /64 each (one subscriber line), so rotating addresses inside it doesn't reset the count.
function ipKey(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (v4) return v4[1];
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("%")[0].split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t];
  return groups.slice(0, 4).map((g) => parseInt(g || "0", 16).toString(16)).join(":") + "::/64";
}

export function getClientIp(req: Request): string {
  // ponytail: Outside Vercel all visitors share one quota; configure trusted ingress before enabling per-client IP limits.
  if (process.env.VERCEL !== "1") return "anonymous";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip");
  return ip ? ipKey(ip) : "anonymous";
}

// Anonymous log of what visitors ask the agent, emailed once a month (see /api/cron/questions).
// Only the question text is kept, with emails and phone numbers redacted: no name, IP or session.
import { redis } from "@/lib/rate-limit";

export const QUESTIONS_KEY = "agent:questions";
const MAX_QUESTIONS = 2_000;
const KEEP_SECONDS = 70 * 24 * 60 * 60; // a missed monthly run still leaves time to recover
const MAX_CHARS = 300;

// via: what answered it. Model-answered paraphrases of known questions are the evidence an embedding cache would need.
export type Via = "rule" | "cache" | "model";
export type LoggedQuestion = { at: string; q: string; mode?: string; locale?: string; via?: Via };

export function redact(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\+?\d(?:[\s().-]?\d){8,}/g, "[phone]") // 9+ digits, so years and metrics survive
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHARS);
}

/** Newest first, capped and expiring. A no-op when Redis isn't configured. */
export async function logQuestion(text: string, mode?: string, locale?: string, via?: Via): Promise<void> {
  const q = redact(text);
  if (!q) return;
  const entry: LoggedQuestion = { at: new Date().toISOString(), q, ...(mode ? { mode } : {}), ...(locale ? { locale } : {}), ...(via ? { via } : {}) };
  await redis([
    ["LPUSH", QUESTIONS_KEY, JSON.stringify(entry)],
    ["LTRIM", QUESTIONS_KEY, 0, MAX_QUESTIONS - 1],
    ["EXPIRE", QUESTIONS_KEY, KEEP_SECONDS],
  ]);
}

/** After emailing `sent` entries: new questions are pushed to the head meanwhile, so drop only the tail. */
export const trimSent = (sent: number): (string | number)[] => ["LTRIM", QUESTIONS_KEY, 0, -(sent + 1)];

/** Plain-text email body, oldest first. Unreadable entries are skipped. */
export function formatDigest(raw: string[]): { count: number; text: string } {
  const entries = raw
    .flatMap((r) => {
      try {
        const e = JSON.parse(r) as LoggedQuestion;
        return typeof e?.q === "string" && typeof e?.at === "string" ? [e] : [];
      } catch {
        return [];
      }
    })
    .reverse();
  const lines = entries.map((e) => `${e.at.slice(0, 10)} · ${e.mode ?? "general"}${e.locale === "ar" ? " · Arabic" : ""}${e.via ? ` · ${e.via}` : ""}\n  ${e.q}`);
  const by = (via: Via) => entries.filter((e) => e.via === via).length;
  const answered = entries.some((e) => e.via)
    ? `Answered by: rules ${by("rule")} · cache ${by("cache")} · model ${by("model")}\n\n`
    : "";
  return {
    count: entries.length,
    text: `${entries.length} question${entries.length === 1 ? "" : "s"} visitors asked your portfolio agent since the last digest:\n\n${answered}${lines.join("\n\n")}\n`,
  };
}

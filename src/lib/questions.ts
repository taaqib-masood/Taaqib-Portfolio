// Anonymous log of what visitors ask the agent, emailed once a month (see /api/cron/questions).
// Only the question text is kept, with emails and phone numbers redacted: no name, IP or session.
import { redis } from "@/lib/rate-limit";

export const QUESTIONS_KEY = "agent:questions";
const MAX_QUESTIONS = 2_000;
const KEEP_SECONDS = 70 * 24 * 60 * 60; // a missed monthly run still leaves time to recover
const MAX_CHARS = 300;

export type LoggedQuestion = { at: string; q: string; mode?: string; locale?: string };

export function redact(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\+?\d(?:[\s().-]?\d){8,}/g, "[phone]") // 9+ digits, so years and metrics survive
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHARS);
}

/** Newest first, capped and expiring. A no-op when Redis isn't configured. */
export async function logQuestion(text: string, mode?: string, locale?: string): Promise<void> {
  const q = redact(text);
  if (!q) return;
  const entry: LoggedQuestion = { at: new Date().toISOString(), q, ...(mode ? { mode } : {}), ...(locale ? { locale } : {}) };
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
  const lines = entries.map((e) => `${e.at.slice(0, 10)} · ${e.mode ?? "general"}${e.locale === "ar" ? " · Arabic" : ""}\n  ${e.q}`);
  return {
    count: entries.length,
    text: `${entries.length} question${entries.length === 1 ? "" : "s"} visitors asked your portfolio agent since the last digest:\n\n${lines.join("\n\n")}\n`,
  };
}

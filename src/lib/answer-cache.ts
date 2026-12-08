// Answers to cacheable questions (the chip questions, and the first question of a chat), so asking again never
// calls a model. A key hashes the whole system prompt, so changing content or instructions starts a fresh cache;
// entries expire after 7 days. Shared in Upstash Redis when configured, otherwise per instance in memory.
import { redis } from "@/lib/rate-limit";

export type CachedAnswer = { text: string; model: string };
const TTL_SECONDS = 7 * 24 * 60 * 60;
const MAX_MEMORY = 500; // per instance, oldest dropped first
const memory = new Map<string, { value: CachedAnswer; expires: number }>();

/** SHA-256 in hex: cache keys can't collide, so no visitor is ever served another question's answer. */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function readAnswer(key: string): Promise<CachedAnswer | undefined> {
  const reply = await redis([["GET", key]]);
  if (!reply) {
    const hit = memory.get(key);
    return hit && hit.expires > Date.now() ? hit.value : undefined;
  }
  try {
    const value = JSON.parse(String(reply[0]?.result)) as Partial<CachedAnswer>;
    return typeof value?.text === "string" && typeof value.model === "string" ? { text: value.text, model: value.model } : undefined;
  } catch {
    return undefined; // a miss (null) or an unreadable entry: answer with the model
  }
}

export async function storeAnswer(key: string, value: CachedAnswer): Promise<void> {
  if (await redis([["SET", key, JSON.stringify(value), "EX", TTL_SECONDS]])) return;
  if (memory.size >= MAX_MEMORY) memory.delete(memory.keys().next().value!);
  memory.set(key, { value, expires: Date.now() + TTL_SECONDS * 1000 });
}

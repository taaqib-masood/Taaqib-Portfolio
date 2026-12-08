// Run offline with: node scripts/check-questions.mjs
// The monthly question digest: what gets stored, how it reads, and that the cron removes only what it sent.
import assert from "node:assert/strict";
import { register } from "node:module";

const src = new URL("../src/", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(
  `export const resolve = (s, c, next) => next(s.startsWith("@/") ? ${JSON.stringify(src)} + s.slice(2) + ".ts" : s, c);`,
));
const { redact, logQuestion, formatDigest, trimSent, QUESTIONS_KEY } = await import("../src/lib/questions.ts");

// Stored text: contact details redacted, years and metrics kept, whitespace collapsed, capped at 300 chars.
assert.equal(redact("Mail me at jane.doe@acme.com or +971 50 133 0057"), "Mail me at [email] or [phone]");
assert.equal(redact("How did 2019-2024 go from ~67% to ~96%?"), "How did 2019-2024 go from ~67% to ~96%?");
assert.equal(redact("  a \n  b  "), "a b");
assert.equal(redact("x".repeat(500)).length, 300);

// Logging: one pipeline call (newest first, capped, expiring); nothing at all without Redis.
let sent = null;
globalThis.fetch = async (_url, options) => { sent = JSON.parse(options.body); return Response.json([]); };
await logQuestion("Hi, call me on 0501330057", "recruiter", "en");
assert.equal(sent, null, "no Redis configured: no request");
process.env.UPSTASH_REDIS_REST_URL = "https://redis.fixture.invalid";
process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic";
await logQuestion("Hi, call me on 0501330057", "recruiter", "en");
assert.deepEqual(sent.map((c) => c[0]), ["LPUSH", "LTRIM", "EXPIRE"]);
const stored = JSON.parse(sent[0][2]);
assert.equal(stored.q, "Hi, call me on [phone]");
assert.deepEqual(Object.keys(stored).sort(), ["at", "locale", "mode", "q"], "nothing about the visitor is stored");

// Digest: oldest first, unreadable entries skipped.
const raw = [
  JSON.stringify({ at: "2026-12-03T10:00:00Z", q: "Newest", mode: "recruiter", locale: "ar" }),
  "not json",
  JSON.stringify({ at: "2026-12-01T10:00:00Z", q: "Oldest" }),
];
const digest = formatDigest(raw);
assert.equal(digest.count, 2);
assert.ok(digest.text.indexOf("Oldest") < digest.text.indexOf("Newest"));
assert.match(digest.text, /2026-12-03 · recruiter · Arabic\n {2}Newest/);
// What answered each question, and the totals: the evidence for (or against) a bigger cache.
await logQuestion("Who is the client?", "general", "en", "rule");
assert.equal(JSON.parse(sent[0][2]).via, "rule");
const routed = formatDigest([JSON.stringify({ at: "2026-12-04T10:00:00Z", q: "Cached", via: "cache" }), JSON.stringify({ at: "2026-12-04T09:00:00Z", q: "Ruled", via: "rule" })]);
assert.match(routed.text, /Answered by: rules 1 · cache 1 · model 0/);
assert.match(routed.text, /2026-12-04 · general · cache\n {2}Cached/);

// Trim after sending: Redis LTRIM semantics (inclusive stop, negative = from the end).
const ltrim = (list, [cmd, key, start, stop]) => {
  assert.equal(cmd, "LTRIM"); assert.equal(key, QUESTIONS_KEY);
  const end = stop < 0 ? list.length + stop : stop;
  return list.slice(start, end + 1);
};
assert.deepEqual(ltrim(["new2", "new1", "old3", "old2", "old1"], trimSent(3)), ["new2", "new1"], "questions that arrived during the send survive");
assert.deepEqual(ltrim(["old3", "old2", "old1"], trimSent(3)), [], "everything sent is removed");
console.log("PASS: redaction, Redis commands, digest order, and trim keeps questions that arrived during the send");

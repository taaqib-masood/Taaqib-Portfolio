import { createGroq } from "@ai-sdk/groq";
import { siteUrl } from "@/lib/site-url";

// The provider chain every AI route uses: Groq's main model, then Groq's second model (it has its own
// per-model quota), then capable free models on OpenRouter, then OpenRouter's free router. The next hop runs only when the one before failed
// before streaming started: a quota (429), an outage (5xx), a missing model, a rejected key or a network
// error. A 400 means the request itself is wrong, so it stops there.
// ponytail: OpenRouter speaks the same chat format, so it goes through the Groq provider instead of a second
// SDK. Its token usage and mid-stream errors are moved to the fields the Groq parser reads (below).
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// Free models picked by testing every free tool-capable model on OpenRouter (Dec 2026: 20 attacks, then the 16
// golden questions twice). These three held every attack; ranked by grounding: super-vl 32/32 with no invented
// figure, ultra 27/32, lightning 22/32. Rejected: lfm-3-1.7b (confirmed the client's initial), flint and
// scaledown/toolcall (empty replies, ~60 s), nano-omni (answered Arabic in English), gemma-4 and particle
// (rate-limited upstream on every try). OpenRouter tries the list in order and allows 3. The free router is a
// separate, last hop: it picks at random among all free models, including the rejected ones.
// ponytail: free models come and go; `qa:agent -- --openrouter` stops if one is withdrawn. To refresh, pin each
// candidate with OPENROUTER_MODEL=<id> and run the attacks and golden questions (README, Quality checks).
export const OPENROUTER_MODELS = ["nvidia/nemotron-3.5-super-vl:free", "nvidia/nemotron-3-ultra-550b-a55b:free", "nvidia/nemotron-3.5-lightning:free"];
const NEXT_HOP = new Set([401, 403, 404, 408, 409, 429]);

type Provider = "Groq" | "OpenRouter";
// Token counts back, and a reasoning budget on top of the answer's: some free models otherwise spend all of
// maxOutputTokens thinking and send no text, and starving their thinking makes them invent more numbers.
const REASONING_BUDGET = 768;
type Hop = { provider: Provider; model: string; key: string; url?: string; models?: string[] };

/** A chat model that falls back across providers, plus which provider answered the last request. */
export function modelWithFallback(primary: string, fallback: string) {
  const { GROQ_API_KEY: groqKey, OPENROUTER_API_KEY: openRouterKey, OPENROUTER_MODEL } = process.env;
  const hops: Hop[] = [];
  if (groqKey) hops.push({ provider: "Groq", model: primary, key: groqKey });
  if (groqKey && fallback !== primary) hops.push({ provider: "Groq", model: fallback, key: groqKey });
  if (openRouterKey && OPENROUTER_MODEL) hops.push({ provider: "OpenRouter", model: OPENROUTER_MODEL, key: openRouterKey, url: OPENROUTER_URL });
  if (openRouterKey && !OPENROUTER_MODEL) {
    hops.push({ provider: "OpenRouter", model: OPENROUTER_MODELS[0], models: OPENROUTER_MODELS, key: openRouterKey, url: OPENROUTER_URL });
    hops.push({ provider: "OpenRouter", model: "openrouter/free", key: openRouterKey, url: OPENROUTER_URL }); // always has a model free
  }
  let answered = 0; // later steps of the same answer (after a tool call) stay on the hop that answered

  const groq = createGroq({
    apiKey: "set-per-hop",
    fetch: async (url: string | URL | Request, opts?: RequestInit) => {
      const body = JSON.parse(String(opts?.body));
      let failed: Response | undefined;
      let error: unknown;
      for (const hop of hops.slice(answered)) {
        await failed?.body?.cancel(); // the previous hop's error body is not needed once we move on
        failed = undefined;
        const headers = new Headers(opts?.headers);
        headers.set("authorization", `Bearer ${hop.key}`);
        if (hop.provider === "OpenRouter") {
          headers.set("http-referer", siteUrl);
          headers.set("x-title", "Taaqib Masood portfolio");
        }
        // OpenRouter gets its own reasoning budget below, so Groq's reasoning_effort stays with Groq.
        const { reasoning_effort, ...rest } = body;
        const sent = { ...(hop.provider === "OpenRouter" ? rest : { ...rest, ...(reasoning_effort ? { reasoning_effort } : {}) }), model: hop.model, ...(hop.provider === "OpenRouter" ? { usage: { include: true }, reasoning: { max_tokens: REASONING_BUDGET, exclude: true }, max_tokens: (body.max_tokens ?? 1024) + REASONING_BUDGET } : {}), ...(hop.models ? { models: hop.models } : {}) };
        try {
          const res = await globalThis.fetch(hop.url ?? url, { ...opts, headers, body: JSON.stringify(sent) });
          if (res.ok) {
            answered = hops.indexOf(hop);
            return hop.provider === "OpenRouter" ? asGroqStream(res) : res;
          }
          if (!NEXT_HOP.has(res.status) && res.status < 500) return res;
          console.warn(`[LLM] ${hop.provider} ${hop.model} returned ${res.status}`);
          failed = res;
        } catch (e) {
          console.warn(`[LLM] ${hop.provider} ${hop.model} failed: ${e instanceof Error ? e.message : String(e)}`);
          error = e;
        }
      }
      if (failed) return failed;
      throw error ?? new Error("No model provider is configured");
    },
  });
  return { model: groq(primary), provider: (): Provider => hops[answered]?.provider ?? "Groq" };
}

/** One log line per failed answer: status and message only. The SDK's error object also carries the whole
 *  request (system prompt and visitor text), so it never goes to the log. Duck-typed so it also reads plain
 *  error objects from a stream. */
export function logModelError(scope: string, error: unknown) {
  const e = (error ?? {}) as { statusCode?: unknown; message?: unknown };
  console.error(`[${scope}] model error status=${String(e.statusCode ?? "none")} ${typeof e.message === "string" ? e.message : String(error)}`);
}

/** Rewrites OpenRouter's stream so the Groq parser keeps its token usage and surfaces its mid-stream errors. */
function asGroqStream(res: Response): Response {
  if (!res.body) return res;
  const fix = (line: string) => {
    if (!line.startsWith("data: {")) return line;
    try {
      const chunk = JSON.parse(line.slice(6));
      if (chunk.error) return `data: ${JSON.stringify({ error: { message: String(chunk.error.message ?? "OpenRouter error"), type: "openrouter_error" } })}`;
      if (chunk.usage && !chunk.x_groq) return `data: ${JSON.stringify({ ...chunk, x_groq: { usage: chunk.usage } })}`;
    } catch { /* not JSON: pass through untouched */ }
    return line;
  };
  let rest = "";
  const lines = new TransformStream<string, string>({
    transform(text, out) {
      const parts = (rest + text).split("\n");
      rest = parts.pop() ?? "";
      for (const part of parts) out.enqueue(fix(part) + "\n");
    },
    flush(out) {
      if (rest) out.enqueue(fix(rest));
    },
  });
  return new Response(res.body.pipeThrough(new TextDecoderStream()).pipeThrough(lines).pipeThrough(new TextEncoderStream()), res);
}

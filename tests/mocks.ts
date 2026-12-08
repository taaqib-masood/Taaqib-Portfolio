// Shared network stubs: every browser test runs against the production build with nothing leaving the machine.
import { expect, type BrowserContext, type Page } from "@playwright/test";

export const PORT = 3100;
export const BASE = `http://localhost:${PORT}`;

/** Analytics beacons are dropped. */
export async function quietNetwork(page: Page) {
  await page.route("**/_vercel/**", (r) => r.fulfill({ status: 200, body: "" }));
}

export async function useArabic(context: BrowserContext) {
  await context.addCookies([{ name: "lang", value: "ar", url: BASE }]);
}

/** The agent, GitHub and contact sections mount as they come near (`Near` in page.tsx; on phones only by scrolling).
 *  Bring each into view until it is real, then go back to the top, so a test sees the whole page. */
export async function mountLazySections(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === "manual"); // hydrated, so the sections can mount
  for (const id of ["agent", "github", "contact"]) {
    // By id at call time: the placeholder can be swapped for the real section mid-scroll.
    await page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" }), id);
    await expect(page.locator(`#${id}[aria-busy="true"]`)).toHaveCount(0);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(1000); // the jump re-picks the latent-space project: let its 2 x 350 ms fade finish
}

// A year of contributions with a fixed pattern, so the calendar looks the same on every run.
const days = Array.from({ length: 365 }, (_, i) => {
  const count = (i * 7) % 5;
  return { date: new Date(Date.UTC(2025, 11, 7) + i * 864e5).toISOString().slice(0, 10), count, level: Math.min(4, count) };
});
export const GITHUB_FEED = {
  repos: [
    { name: "smart-hospital-agent", stars: 3, forks: 0, language: "HTML" },
    { name: "stock-market-forecasting-risk-analytics", stars: 0, forks: 0, language: "Python" },
  ],
  contributions: { total: days.reduce((n, d) => n + d.count, 0), days },
};

/** `/api/github`, fixed (or failing). */
export async function mockGithub(page: Page, mode: "ok" | "fail" = "ok") {
  await page.route("**/api/github", (r) =>
    mode === "fail"
      ? r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ repos: null, contributions: null }) })
      : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(GITHUB_FEED) }));
}

/** What models really send: a wide table with <br> in its cells, a list, code, a link and an unbroken token. */
export const MARKDOWN_ANSWER = [
  "Here is how the public repos compare:",
  "",
  "| Repo | Focus | Core stack | Architecture highlights |",
  "| --- | --- | --- | --- |",
  "| smart-hospital-agent | AI-powered WhatsApp receptionist | Next 13, TypeScript, Supabase (PostgreSQL + RLS), WhatsApp Cloud API, Razorpay | • Deterministic WhatsApp FSM (idle→greeting→collect_name→show_doctors→confirm_slot→booked)<br>• Multi-tenant auth via 13 RLS tables<br>• Razorpay webhook for deposit reconciliation |",
  "| stock-market-forecasting-risk-analytics | Quant-ML trading platform | Python 3.11, ARIMA, LightGBM, FinBERT, SHAP, MLflow | • Feature-engineered pipeline: ARIMA + LightGBM ensemble<br>• Risk rules enforced in a declarative config |",
  "",
  "- Grounded in my CV, demos via `get_live_demo`",
  "- Code is on [GitHub](https://github.com/taaqib-masood)",
  "",
  "An unbroken token: supercalifragilisticexpialidocious_supercalifragilisticexpialidocious_supercalifragilisticexpialidocious",
].join("\n");

export type ChatScenario = "success" | "tool-error" | "interrupted" | "error" | "markdown" | "stream-error";

/**
 * Scripts `/api/chat/stream` in the AI SDK's UI message stream protocol. Change `scenario` between messages;
 * `requests` records each body and its interview-mode header. `answer` replaces the markdown text, `status`
 * and `error` set the failure the "error" and "stream-error" scenarios return.
 */
export async function mockChat(page: Page) {
  const chat = {
    scenario: "success" as ChatScenario, answer: MARKDOWN_ANSWER, status: 500, error: "Mock provider unavailable",
    requests: [] as { body: { messages: { role: string; parts: { text: string }[] }[] }; mode: string | null }[],
  };
  await page.route("**/api/chat/stream", async (route) => {
    const req = route.request();
    chat.requests.push({ body: req.postDataJSON(), mode: req.headers()["x-interview-mode"] ?? null });
    const n = chat.requests.length, s = chat.scenario;
    if (s === "error") return route.fulfill({ status: chat.status, contentType: "application/json", body: JSON.stringify({ error: chat.error }) });
    const chunks: object[] = [{ type: "start", messageId: `mock-${n}` }, { type: "start-step" }];
    if (s === "stream-error") chunks.push({ type: "error", errorText: chat.error });
    else if (s !== "markdown") {
      chunks.push(
        { type: "tool-input-start", toolCallId: `call-${n}`, toolName: "get_live_demo" },
        { type: "tool-input-delta", toolCallId: `call-${n}`, inputTextDelta: '{"slug":"smart-hospital-agent"}' },
        { type: "tool-input-available", toolCallId: `call-${n}`, toolName: "get_live_demo", input: { slug: "smart-hospital-agent" } },
      );
      if (s !== "interrupted") chunks.push(s === "tool-error"
        ? { type: "tool-output-error", toolCallId: `call-${n}`, errorText: "Mock tool failed" }
        : { type: "tool-output-available", toolCallId: `call-${n}`, output: '{"title":"Reva AI"}' });
    }
    if (s === "success" || s === "markdown") chunks.push(
      { type: "text-start", id: "text-1" },
      { type: "text-delta", id: "text-1", delta: s === "markdown" ? chat.answer : "Mock portfolio answer." },
      { type: "text-end", id: "text-1" },
    );
    chunks.push(
      { type: "finish-step" },
      { type: "message-metadata", messageMetadata: { model: "openai/gpt-oss-20b" } },
      { type: "finish", ...(s === "success" || s === "markdown" ? { messageMetadata: { outputTokens: 12 } } : {}) },
    );
    await route.fulfill({
      status: 200,
      headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
      body: chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n",
    });
  });
  return chat;
}

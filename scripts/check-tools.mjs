// Run offline with: node scripts/check-tools.mjs
// get_project must resolve exact slugs and titles before keyword heuristics ("mcp code review" is not the gateway).
import assert from "node:assert/strict";
import { register } from "node:module";

// Resolve the "@/..." path alias to src/ so the real tools module loads under plain Node.
const src = new URL("../src/", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(
  `export const resolve = (s, c, next) => next(s.startsWith("@/") ? ${JSON.stringify(src)} + s.slice(2) + ".ts" : s, c);`,
));
const { tools } = await import("../src/lib/tools.ts");
const slugOf = async (q) => JSON.parse(await tools.get_project.execute({ slug: q })).slug;

const cases = {
  "mcp code review": "mcp-code-review-pipeline",
  "mcp gateway": "mcp-code-mode-gateway",
  "order agent": "b2b-whatsapp-order-agent",
  "whatsapp order agent": "b2b-whatsapp-order-agent",
  "voice agent": "voice-router",
  "agentic-engine": "agentic-engine",
  reva: "smart-hospital-agent",
  ltts: "ltts-proctoring-portal",
  stock: "stock-forecasting-risk",
  "atlas-ai": "atlas-ai",
};
for (const [q, want] of Object.entries(cases)) assert.equal(await slugOf(q), want, q);
console.log(`PASS: get_project resolves ${Object.keys(cases).length} queries to the right project`);

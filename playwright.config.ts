import { defineConfig } from "@playwright/test";
import { BASE, PORT } from "./tests/mocks";

// Browser QA against the production build (run `next build` first; `npm run qa` does both).
// Specs pick their own viewports; screenshots are stored per platform, so a Mac and Linux keep separate baselines.
export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", scale: "css" } },
  fullyParallel: true,
  reporter: [["list"], ["html", { open: "never" }]],
  // VIDEO=1 records every test (npm run qa:headed does, so a run can be watched back).
  use: { baseURL: BASE, viewport: { width: 1440, height: 900 }, trace: "retain-on-failure", screenshot: "only-on-failure", video: process.env.VIDEO ? "on" : "off" },
  // Keys are set empty, so a developer's .env.local can't fill them (Next leaves set variables alone): the browser
  // suites mock every API, so they must never spend model quota or touch production Redis or email.
  webServer: { command: `npx next start -p ${PORT}`, url: BASE, reuseExistingServer: false /* never test a stale build left running */, timeout: 120_000,
    env: { ...(process.env as Record<string, string>), ...Object.fromEntries(["GROQ_API_KEY", "OPENROUTER_API_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "RESEND_API_KEY"].map((k) => [k, ""])) } },
});

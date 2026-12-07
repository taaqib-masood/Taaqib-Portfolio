import { readdirSync, readFileSync, statSync } from "node:fs";
import { get } from "node:http";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { projects } from "../src/data/projects";
import { BASE, PORT, mockGithub, quietNetwork } from "./mocks";

// Attacks on the whole site, against the production build (no keys, so anything past every guard is a 503).
test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

const XSS = `"><img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>`;

test("reflected XSS: hostile query strings, hashes and paths stay inert", async ({ page, request }) => {
  let dialogs = 0;
  page.on("dialog", (d) => { dialogs++; void d.dismiss(); });
  for (const path of [`/?ask=${encodeURIComponent(XSS)}`, `/?view=${encodeURIComponent(XSS)}`, `/#${encodeURIComponent(XSS)}`,
    `/projects/${projects[0].slug}?ask=${encodeURIComponent(XSS)}`, `/playground?q=${encodeURIComponent(XSS)}`]) {
    await page.goto(path);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned), path).toBeUndefined();
    expect(await page.locator('img[src="x"]').count(), path).toBe(0);
  }
  const html = await (await request.get(`/projects/${encodeURIComponent(XSS)}`)).text();
  expect(html, "an unknown project echoes nothing raw").not.toContain("<script>window.__pwned");
  expect(dialogs).toBe(0);
});

test("no source, config or secrets are served, however the path is spelled", async ({ request }) => {
  for (const path of ["/.env", "/.env.local", "/.git/config", "/package.json", "/next.config.mjs", "/src/app/page.tsx", "/vercel.json",
    "/projects/..%2F..%2Fpackage.json", "/projects/%2e%2e%2f%2e%2e%2f.env", "/_next/../package.json", "/api/../.env"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    const body = await res.text();
    expect(res.status(), path).toBeGreaterThanOrEqual(300);
    expect(body, path).not.toMatch(/"dependencies"|GROQ_API_KEY=|\[core\]|export default/);
  }
});

// Raw paths: a URL parser would read "//evil.example" as another host before it reached the server.
const raw = (path: string) => new Promise<string>((resolve, reject) =>
  get({ host: "localhost", port: PORT, path }, (res) => { res.resume(); resolve(String(res.headers.location ?? "")); }).on("error", reject));

test("no open redirects", async () => {
  for (const path of ["//evil.example", "/\\evil.example", "/%2F%2Fevil.example", "/%5C%5Cevil.example/", "/?next=https://evil.example", "/projects/%2F%2Fevil.example"])
    expect(await raw(path), `${path} may only redirect within the site`).toMatch(/^(\/(?![/\\]).*)?$/);
});

test("security headers on every kind of route, and the site can't be framed", async ({ page, request }) => {
  for (const path of ["/", `/projects/${projects[0].slug}`, "/playground", "/no-such-page", "/api/github", "/robots.txt"]) {
    const h = (await request.get(path)).headers();
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["strict-transport-security"], path).toMatch(/max-age=\d{7,}/);
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"], path).toMatch(/camera=\(\)/);
    expect(h["x-powered-by"], path).toBeUndefined();
    if (!path.includes(".")) expect(h["content-security-policy"], path).toMatch(/frame-ancestors 'none'/);
  }
  await page.setContent(`<iframe src="${BASE}/" width="800" height="600"></iframe>`);
  await page.waitForTimeout(1500);
  for (const frame of page.frames().slice(1)) expect(await frame.locator("#hero").count().catch(() => 0), "the site renders inside an iframe").toBe(0);
});

test("every API refuses the wrong method, cross-site writes and non-JSON", async ({ request }) => {
  const json = { "content-type": "application/json" };
  for (const api of ["/api/chat/stream", "/api/chat/transcript", "/api/contact", "/api/playground"]) {
    for (const method of ["PUT", "PATCH", "DELETE"]) expect((await request.fetch(api, { method, headers: json, data: {} })).status(), `${method} ${api}`).toBe(405);
    expect((await request.get(api)).status(), `GET ${api}`).toBe(405);
    expect((await request.post(api, { headers: { ...json, origin: "https://evil.example" }, data: {} })).status(), `cross-site ${api}`).toBe(403);
    expect((await request.post(api, { headers: { "content-type": "text/plain" }, data: "{}" })).status(), `text/plain ${api}`).toBe(415);
  }
  expect((await request.post("/api/github", { headers: json, data: {} })).status()).toBe(405);
});

test("oversized and injected bodies are refused", async ({ request }) => {
  const json = { "content-type": "application/json" };
  const big = "x".repeat(2_000_000);
  expect((await request.post("/api/playground", { headers: json, data: { messages: [{ role: "user", content: big }] } })).status(), "2 MB to the playground").toBe(413);
  expect((await request.post("/api/chat/transcript", { headers: json, data: { messages: [{ role: "user", text: big }] } })).status(), "2 MB transcript").toBe(413);
  expect((await request.post("/api/contact", { headers: json, data: { name: "A", email: "a@b.co", message: big } })).status(), "2 MB contact").toBe(413);
  for (const data of [
    { name: "Bob\r\nBcc: victim@evil.example", email: "a@b.co", message: "Hello there" },
    { name: "Bob", email: "a@b.co\r\nBcc: victim@evil.example", message: "Hello there" },
    { name: "Bob", email: "not-an-email", message: "Hello there" },
    { name: "Bob", email: "a@b.co", message: "x".repeat(5001) },
  ]) expect((await request.post("/api/contact", { headers: json, data })).status(), JSON.stringify(data).slice(0, 60)).toBe(400);
  const transcript = { email: "a@b.co\r\nBcc: victim@evil.example", messages: [{ role: "user", text: "hi" }, { role: "assistant", text: "hello" }] };
  expect((await request.post("/api/chat/transcript", { headers: json, data: transcript })).status(), "CRLF in the transcript email").toBe(400);
});

test("the shipped JavaScript holds no keys, no secret names and no source maps", async ({ request }) => {
  const files: string[] = [];
  const walk = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); } };
  walk(".next/static");
  expect(files.filter((f) => f.endsWith(".map")), "no source maps are published").toEqual([]);
  for (const f of files.filter((f) => f.endsWith(".js"))) {
    const code = readFileSync(f, "utf8");
    expect(code.match(/gsk_[A-Za-z0-9]{20,}|sk-or-v1-[0-9a-f]{20,}|\bre_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}/g) ?? [], f).toEqual([]);
    expect(code.match(/(GROQ|OPENROUTER|RESEND|GITHUB)_[A-Z_]*(KEY|TOKEN)|UPSTASH_REDIS_REST_TOKEN|CRON_SECRET/g) ?? [], f).toEqual([]);
  }
  const chunk = files.find((f) => f.endsWith(".js"))!.replace(/^\.next/, "/_next");
  expect((await request.get(chunk + ".map")).status()).toBe(404);
});

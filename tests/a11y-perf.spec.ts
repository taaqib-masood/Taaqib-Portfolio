import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mockChat, mockGithub, mountLazySections, quietNetwork, useArabic } from "./mocks";

test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

// WCAG 2.1 AA, serious and critical findings fail; WebGL canvases are decoration (aria-hidden) and skipped.
async function axe(page: Page, scope = "body") {
  const { violations } = await new AxeBuilder({ page }).include(scope).exclude("canvas").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} → ${v.nodes[0]?.target.join(" ")}`);
}

for (const [path, lang] of [["/", "en"], ["/", "ar"], ["/projects/b2b-whatsapp-order-agent", "en"]] as const) {
  test(`accessibility: ${path} (${lang})`, async ({ page, context }) => {
    if (lang === "ar") await useArabic(context);
    await page.goto(path);
    if (path === "/") await mountLazySections(page); // otherwise the chat, GitHub and contact sections go unchecked
    expect(await axe(page)).toEqual([]);
  });
}

test("accessibility: the chat after an answer with a table, list, code and link", async ({ page }) => {
  const chat = await mockChat(page);
  chat.scenario = "markdown";
  await page.goto("/");
  await page.getByRole("textbox", { name: "Chat input" }).fill("Compare your public repos");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator("#agent .agent-md table")).toBeVisible();
  await expect(page.getByTestId("agent-metrics")).toContainText("complete");
  expect(await axe(page, "#agent")).toEqual([]);
});

test("keyboard: Tab reaches the hero buttons with a visible focus ring", async ({ page }) => {
  await page.goto("/");
  let focused = "";
  for (let i = 0; i < 40 && focused !== "See my work"; i++) {
    await page.keyboard.press("Tab");
    focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  }
  expect(focused).toBe("See my work");
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement!);
    return (s.outlineStyle !== "none" && s.outlineWidth !== "0px") || s.boxShadow !== "none";
  });
  expect(ring, "visible focus indicator").toBe(true);
  await expect(page.getByRole("textbox", { name: "Chat input" })).toBeEditable();
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the project scene steps aside and the grid carries the content", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('div[style*="220vh"]')).toBeHidden();
    await expect(page.locator("#project-grid")).toBeVisible();
  });
});

// A mid-range phone on a slow network: 4x CPU slowdown, ~1.6 Mbps, 150 ms round trips.
test("performance: LCP and layout shift on a throttled phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    w.__lcp = 0; w.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) w.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const { lcp, cls } = await page.evaluate(() => { const w = window as unknown as { __lcp: number; __cls: number }; return { lcp: w.__lcp, cls: w.__cls }; });
  console.log(`throttled phone: LCP ${Math.round(lcp)} ms, CLS ${cls.toFixed(3)}`);
  expect(lcp, "LCP (ms)").toBeLessThanOrEqual(2500);
  expect(cls, "CLS").toBeLessThanOrEqual(0.1);
});

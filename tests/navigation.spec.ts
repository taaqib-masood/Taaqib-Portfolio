import { expect, test, type Page } from "@playwright/test";
import { projects } from "../src/data/projects";
import { mockGithub, quietNetwork } from "./mocks";

test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

/** The section has arrived: its top is in the upper half of the viewport. */
const arrived = (page: Page, id: string) =>
  page.waitForFunction((i) => { const r = document.getElementById(i)!.getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > 0; }, id);

test("hero buttons land on their sections", async ({ page }) => {
  await page.goto("/");
  for (const [name, id] of [["See my work", "experience"], ["For businesses", "services"]] as const) {
    await page.locator("#hero").getByRole("link", { name, exact: true }).click();
    await arrived(page, id);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  await page.locator("#hero").getByRole("button", { name: /Interview my AI instead/ }).click();
  await arrived(page, "agent");
});

// A slow phone shows the page before it is interactive. A scroll made in that gap must survive the page waking up.
test("an early scroll on a slow phone is kept once the page is interactive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForSelector("#about");
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 2500);
  await page.waitForFunction(() => history.scrollRestoration === "manual"); // the home page sets it once hydrated
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY), "scroll position after hydration").toBeGreaterThan(1000);
});

test("the ⌘K palette jumps to a section", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Ask the Agent" }).click();
  await arrived(page, "agent");
});

test("the project scene's skip link lands on the project grid", async ({ page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: /Skip to all projects/ });
  await skip.scrollIntoViewIfNeeded();
  await skip.click();
  await arrived(page, "project-grid");
});

test("a project card opens its details", async ({ page }) => {
  await page.goto("/");
  const grid = page.locator("#project-grid");
  await grid.scrollIntoViewIfNeeded();
  await grid.getByRole("heading").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("every case study renders, and unknown pages 404", async ({ request }) => {
  for (const p of projects) {
    const res = await request.get(`/projects/${p.slug}`);
    expect(res.status(), p.slug).toBe(200);
    expect(await res.text(), p.slug).toContain("<h1");
  }
  expect((await request.get("/projects/not-a-project")).status()).toBe(404);
  expect((await request.get("/not-a-page")).status()).toBe(404);
});

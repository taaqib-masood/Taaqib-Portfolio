import { expect, test } from "@playwright/test";
import { caseStudies } from "../src/data/case-studies";
import { projects } from "../src/data/projects";
import { mockGithub, quietNetwork, useArabic } from "./mocks";

test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

test("Arabic renders right to left", async ({ page, context }) => {
  await useArabic(context);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("#hero")).toContainText("قابِل وكيلي الذكي بدلاً مني");
});

test("the language switch flips the page and is remembered", async ({ page }) => {
  await page.goto("/");
  await page.locator("#language-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

// The reading mode: a cookie the server reads, so every page renders it from the first paint.
const reva = projects.find((p) => p.slug === "smart-hospital-agent")!;
const PLAIN = caseStudies[reva.slug].plain, TECH = reva.blurb;

test("Plain English swaps the copy you can see and is remembered", async ({ page }) => {
  await page.goto("/");
  const grid = page.locator("#project-grid");
  await expect(grid).toContainText(TECH);
  await page.getByRole("button", { name: "Plain English" }).click();
  await expect(page.locator("#hero")).toContainText("I build software where AI does real work");
  await expect(grid).toContainText(PLAIN);
  await expect(grid).not.toContainText(TECH);
  await page.reload();
  await expect(page.getByRole("button", { name: "Plain English" })).toHaveAttribute("aria-pressed", "true");
  await expect(grid).toContainText(PLAIN);
});

test("the case study follows the mode, server-rendered and live", async ({ page, request }) => {
  // Server-rendered from the cookie: no Technical flash for a Plain visitor.
  const html = await (await request.get(`/projects/${reva.slug}`, { headers: { cookie: "audience=plain" } })).text();
  const header = html.match(/<header[\s\S]*?<\/header>/)![0]; // the meta description keeps the blurb, which is fine
  expect(header).toContain(PLAIN.slice(0, 40));
  expect(header).not.toContain(TECH.slice(0, 40));
  await page.goto("/");
  await page.getByRole("button", { name: "Plain English" }).click();
  await page.goto(`/projects/${reva.slug}`);
  await expect(page.locator("header")).toContainText(PLAIN);
  await expect(page.getByText("Technical details")).toBeVisible();
  await expect(page.locator("#arch")).toBeHidden(); // architecture folded, one click away
  await page.getByText("Technical details").click();
  await expect(page.locator("#arch")).toBeVisible();
  await page.getByRole("button", { name: "Technical", exact: true }).click();
  await expect(page.locator("header")).toContainText(TECH);
  await expect(page.locator("#arch")).toBeVisible();
});

test("a ?view=plain link sets the mode once and leaves the URL clean", async ({ page, context }) => {
  await page.goto(`/projects/${reva.slug}?view=plain`);
  await expect(page.locator("header")).toContainText(PLAIN);
  await expect(page).toHaveURL(new RegExp(`/projects/${reva.slug}$`));
  expect((await context.cookies()).find((c) => c.name === "audience")?.value).toBe("plain");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Plain English" })).toHaveAttribute("aria-pressed", "true");
});

test("Arabic and Plain English together", async ({ page, context }) => {
  await useArabic(context);
  await context.addCookies([{ name: "audience", value: "plain", url: "http://localhost:3100" }]);
  await page.goto(`/projects/${reva.slug}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("التفاصيل التقنية")).toBeVisible();
  await expect(page.locator("header")).not.toContainText(PLAIN); // shown in Arabic, not English
});

test("the floating bar steps aside on the way down and returns on the way up", async ({ page }) => {
  await page.goto("/");
  const bar = page.locator("#language-toggle");
  await expect(bar).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
  await expect(bar).toHaveCSS("opacity", "0");
  await expect(bar).toHaveCSS("pointer-events", "none");
  await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
  await expect(bar).toHaveCSS("opacity", "1");
});

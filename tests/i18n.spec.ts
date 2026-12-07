import { expect, test } from "@playwright/test";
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

test("Plain English swaps the copy and is remembered", async ({ page }) => {
  await page.goto("/");
  const plain = page.getByRole("button", { name: "Plain English" });
  await plain.click();
  await expect(page.locator("#hero")).toContainText("I build software where AI does real work");
  await page.reload();
  await expect(page.getByRole("button", { name: "Plain English" })).toHaveAttribute("aria-pressed", "true");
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

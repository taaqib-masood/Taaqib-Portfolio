import { expect, test, type Page } from "@playwright/test";
import { mockChat, mockGithub, mountLazySections, quietNetwork, useArabic } from "./mocks";

// Screenshot baselines per section. Re-approve after an intended design change: npm run qa:visual:update.
// Stable by construction: a fixed clock (same time labels, same day/night), reduced motion, mocked feeds,
// WebGL canvases masked and the fixed page chrome hidden (it is covered by the layout rules instead).
test.use({ reducedMotion: "reduce" });
// Baselines are taken headless (npm run qa); a headed browser antialiases text a little differently.
test.skip(({ headless }) => !headless, "screenshot baselines are compared headless only");
const CASES: [width: number, lang: "en" | "ar"][] = [[390, "en"], [1280, "en"], [1440, "en"], [390, "ar"], [1440, "ar"]];
const SECTIONS = ["hero", "experience", "projects", "agent", "github", "contact"];

/** Toggles, phone bar, menu button, status bar: fixed chrome lands wherever the viewport happens to be. Run before
 *  each shot, since some of it (scroll to top) only appears after scrolling. */
const hideFixedChrome = (page: Page) => page.evaluate(() => {
  for (const el of document.querySelectorAll<HTMLElement>("body *")) if (getComputedStyle(el).position === "fixed") el.style.visibility = "hidden";
});

for (const [width, lang] of CASES) {
  test(`sections at ${width}px (${lang})`, async ({ page, context }) => {
    if (lang === "ar") await useArabic(context);
    await page.clock.setFixedTime(new Date("2026-12-06T08:30:00Z"));
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await quietNetwork(page);
    await mockGithub(page);
    await page.goto("/");
    await mountLazySections(page);
    await page.evaluate(() => document.fonts.ready);
    for (const id of SECTIONS) {
      const section = page.locator(`#${id}`);
      // Scroll the whole section through the viewport first: content that fades in on view would otherwise be
      // captured invisible (or half visible, depending on timing).
      await page.evaluate(async (sid) => {
        const el = document.getElementById(sid)!, top = el.getBoundingClientRect().top + scrollY;
        for (let y = top; y < top + el.offsetHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
        scrollTo(0, top);
      }, id);
      await page.waitForTimeout(700);
      await hideFixedChrome(page);
      await expect(section).toHaveScreenshot(`${id}-${width}-${lang}.png`, { mask: [page.locator("canvas")] });
    }
  });
}

test("agent answer with a wide table", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-06T08:30:00Z"));
  await quietNetwork(page);
  await mockGithub(page);
  const chat = await mockChat(page);
  chat.scenario = "markdown";
  await page.goto("/");
  await page.getByRole("textbox", { name: "Chat input" }).fill("Compare your public repos");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  const answer = page.locator("#agent .agent-md").last();
  await expect(answer.locator("table")).toBeVisible();
  await hideFixedChrome(page);
  // The trace's timings differ on every run, so the bubble is the subject here.
  await expect(answer.locator("xpath=..")).toHaveScreenshot("agent-answer-table-1440-en.png");
});

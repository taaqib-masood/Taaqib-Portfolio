import { expect, test } from "@playwright/test";
import { mockGithub, mountLazySections, quietNetwork, useArabic } from "./mocks";

// Layout rules at the widths people actually use, in both languages where they matter.
const CASES: [width: number, lang: "en" | "ar"][] = [
  [390, "en"], [768, "en"], [1024, "en"], [1280, "en"], [1440, "en"], [1920, "en"], [390, "ar"], [1440, "ar"],
];
const SECTIONS = ["hero", "about", "experience", "projects", "skills", "agent", "github", "services", "contact"];

for (const [width, lang] of CASES) {
  test(`layout at ${width}px (${lang})`, async ({ page, context }) => {
    if (lang === "ar") await useArabic(context);
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await quietNetwork(page);
    await mockGithub(page);
    await page.goto("/");
    await mountLazySections(page);

    // Nothing is wider than the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "horizontal overflow (px)").toBeLessThanOrEqual(0);

    // Landing on any section (as a link or button takes you there), nothing fixed covers a control in the top half
    // of the screen: the floating bar, the phone header. A control counts as covered when its centre isn't clickable.
    const covered = await page.evaluate(async (ids) => {
      const out: string[] = [];
      const fixedAncestor = (el: Element | null) => {
        for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).position === "fixed") return n;
        return null;
      };
      for (const id of ids) {
        const section = document.getElementById(id);
        if (!section) continue;
        section.scrollIntoView({ block: "start", behavior: "instant" });
        await new Promise((r) => setTimeout(r, 350)); // the bar's 200ms transition
        for (const c of section.querySelectorAll("a, button, input, textarea, select")) {
          const r = c.getBoundingClientRect();
          if (!r.width || !r.height || r.top < 0 || r.top > innerHeight / 2 || getComputedStyle(c).visibility === "hidden") continue;
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const cover = fixedAncestor(hit);
          if (hit && cover && !cover.contains(c) && !c.contains(hit)) out.push(`#${id}: ${(c.textContent || c.getAttribute("aria-label") || c.tagName).trim().slice(0, 40)}`);
        }
      }
      return out;
    }, SECTIONS);
    expect(covered, "controls covered by fixed elements").toEqual([]);

    // Beside the photo, the globe starts at least 16px below the hero buttons.
    if (width >= 1024) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      const gap = await page.evaluate(() => {
        const cta = document.querySelector('#hero a[href="#experience"]')!.parentElement!.getBoundingClientRect();
        const globe = document.querySelector("#hero .bottom-full")!.getBoundingClientRect();
        return Math.round(globe.top - cta.bottom);
      });
      expect(gap, "gap between hero buttons and globe (px)").toBeGreaterThanOrEqual(16);
    }
  });
}

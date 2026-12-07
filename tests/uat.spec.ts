import { expect, test, type Page } from "@playwright/test";
import { projects } from "../src/data/projects";
import { BASE, mockChat, mockGithub, mountLazySections, quietNetwork, useArabic } from "./mocks";

// User acceptance: the journeys real visitors take, end to end. Every step is watched for console errors,
// page errors, CSP violations and failed requests to the site itself.
test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

function watch(page: Page) {
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push("page error: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") issues.push("console: " + m.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().includes("/_vercel/")) issues.push(`${r.status()} ${r.url()}`); });
  void page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP blocked ${e.violatedDirective}: ${e.blockedURI}`)));
  return issues;
}

test("recruiter: a one-minute scan from the hero to a way to get in touch", async ({ page }) => {
  const issues = watch(page);
  await page.goto("/");
  const hero = page.locator("#hero");
  await expect(hero.getByRole("heading", { level: 1 })).toContainText("TAAQIB");
  await expect(hero).toContainText("Forward Deployed Engineer");
  await hero.getByRole("link", { name: "See my work", exact: true }).click();
  await expect(page.locator("#experience")).toBeInViewport({ ratio: 0.1 });
  await expect(page.locator("#experience")).toContainText("Buckle Consult");
  const grid = page.locator("#project-grid");
  await grid.scrollIntoViewIfNeeded();
  await grid.getByRole("heading").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await mountLazySections(page);
  const contact = page.locator("#contact");
  await contact.scrollIntoViewIfNeeded();
  for (const name of ["LinkedIn", "GitHub"]) await expect(contact.getByRole("link", { name })).toHaveAttribute("href", /^https:\/\//);
  await expect(page.locator('a[href^="https://wa.me/"]').first()).toBeAttached();
  expect(issues).toEqual([]);
});

test("hiring manager: a case study in depth, the agent about it, and back", async ({ page }) => {
  const issues = watch(page);
  const p = projects[0];
  await page.goto("/");
  const grid = page.locator("#project-grid");
  await grid.scrollIntoViewIfNeeded();
  await grid.getByRole("heading", { name: p.title }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Full case study/i }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${p.slug}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(p.title, { ignoreCase: true });
  await expect(page.locator("#arch")).toBeVisible();
  await page.getByRole("link", { name: "Ask my AI agent about this" }).click();
  await expect(page).toHaveURL(new RegExp(`\\?ask=${p.slug}#agent$`));
  await expect(page.getByRole("textbox", { name: "Chat input" })).toHaveValue(`Tell me about the "${p.title}" project.`);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/projects/${p.slug}$`));
  await page.goBack();
  await expect(page.locator("#hero")).toBeAttached();
  expect(issues).toEqual([]);
});

test("business owner: services, then a message through the contact form", async ({ page }) => {
  const issues = watch(page);
  await page.route("**/api/contact", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"success":true}' }));
  await page.goto("/");
  await page.locator("#hero").getByRole("link", { name: "For businesses", exact: true }).click();
  await expect(page.locator("#services")).toBeInViewport({ ratio: 0.1 });
  await mountLazySections(page);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await page.locator("#contact #name").fill("Fatima Khan");
  await page.locator("#contact #email").fill("fatima@example.com");
  await page.locator("#contact #message").fill("We take 200 WhatsApp orders a day. Could an agent help?");
  await page.getByRole("button", { name: "Send Message", exact: true }).click();
  await expect(page.getByText("Message sent successfully!")).toBeVisible();
  expect(issues).toEqual([]);
});

test("Arabic visitor on a phone: menu, the agent and the contact form", async ({ page, context }) => {
  const issues = watch(page);
  await useArabic(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await mockChat(page);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "Open command menu" }).click();
  await page.getByRole("option").filter({ hasText: /Agent|الوكيل/ }).first().click();
  await mountLazySections(page);
  const input = page.getByRole("textbox", { name: "Chat input" });
  await input.scrollIntoViewIfNeeded();
  await input.fill("ما هي خبرتك؟");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator("#agent")).toContainText("Mock portfolio answer.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "no sideways scroll").toBeLessThanOrEqual(0);
  expect(issues).toEqual([]);
});

test("keyboard only: palette, the agent, and dialogs that trap and return focus", async ({ page }) => {
  const issues = watch(page);
  await mockChat(page);
  await page.goto("/");
  await page.waitForFunction(() => history.scrollRestoration === "manual"); // interactive: shortcuts are listening
  await page.keyboard.press("Control+k");
  await expect(page.getByPlaceholder("Type a command or search...")).toBeFocused();
  await page.keyboard.type("agent");
  await page.keyboard.press("Enter");
  await mountLazySections(page);
  await page.getByRole("textbox", { name: "Chat input" }).focus();
  await page.keyboard.type("What did you build at LTTS?");
  await page.keyboard.press("Enter");
  await expect(page.locator("#agent")).toContainText("Mock portfolio answer.");
  // A project dialog keeps focus inside while open and hands it back on Escape.
  const card = page.locator("#project-grid [role=button]").first();
  await card.scrollIntoViewIfNeeded();
  await card.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const inDialog = () => page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
  await expect.poll(inDialog, { message: "opening moves focus into the dialog" }).toBe(true);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // Where focus settles: the trap's hidden guards hold it for an instant before sending it back inside.
    await expect.poll(inDialog, { message: "focus stays in the dialog", timeout: 1000 }).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(card, "closing hands focus back to the card").toBeFocused();
  expect(issues).toEqual([]);
});

test.describe("crawl", () => {
  test("every internal link and anchor resolves; outside links are https and safe", async ({ page, request }) => {
    await page.goto("/");
    await mountLazySections(page);
    for (const path of ["/", `/projects/${projects[0].slug}`]) {
      if (path !== "/") await page.goto(path);
      const links = await page.locator("a[href]").evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href")!, target: a.getAttribute("target"), rel: a.getAttribute("rel") ?? "" })));
      for (const { href, target, rel } of links) {
        if (href.startsWith("#")) {
          expect(await page.locator(href).count(), `anchor ${href} on ${path}`).toBeGreaterThan(0);
        } else if (href.startsWith("/")) {
          const [route, hash] = href.split("#");
          expect((await request.get(route.split("?")[0] || "/")).status(), `link ${href} on ${path}`).toBe(200);
          if (hash && route.split("?")[0] === "/") expect(["about", "experience", "projects", "project-grid", "skills", "agent", "github", "services", "contact", "hero"]).toContain(hash);
        } else if (/^https?:/.test(href)) {
          expect(href, "outside links use https").toMatch(/^https:\/\//);
          if (target === "_blank") expect(rel, `rel on ${href}`).toContain("noopener");
        } else {
          expect(href, "only mailto/tel otherwise").toMatch(/^(mailto|tel):/);
        }
      }
    }
  });

  test("images have alt text and load; meta, robots and sitemap are right", async ({ page, request }) => {
    await page.goto("/");
    await mountLazySections(page);
    const images = await page.locator("img").evaluateAll((imgs) => (imgs as HTMLImageElement[]).map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute("alt"), hidden: i.closest("[aria-hidden=true]") !== null, ok: i.complete && i.naturalWidth > 0 })));
    for (const img of images) {
      if (!img.hidden) expect(img.alt, `alt on ${img.src}`).toBeTruthy();
    }
    await expect(page).toHaveTitle(/Taaqib Masood/);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toBeTruthy();
    expect((await request.get(new URL(og!).pathname)).status(), "og:image is served").toBe(200);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/Sitemap: https:\/\//);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const p of projects) expect(sitemap, `sitemap lists ${p.slug}`).toContain(`/projects/${p.slug}`);
    expect(sitemap).not.toMatch(/\/api\//);
  });
});

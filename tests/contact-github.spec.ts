import { expect, test } from "@playwright/test";
import { mockGithub, quietNetwork } from "./mocks";

test.beforeEach(async ({ page }) => { await quietNetwork(page); });

test("contact form: validation, then success and failure", async ({ page }) => {
  await mockGithub(page);
  let status = 200;
  await page.route("**/api/contact", (r) => r.fulfill({ status, contentType: "application/json", body: status === 200 ? '{"ok":true}' : '{"error":"down"}' }));
  await page.goto("/");
  const form = page.locator("#contact form");
  await form.scrollIntoViewIfNeeded();
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(form.getByRole("alert").first()).toBeVisible(); // empty fields are rejected before any request

  await form.getByLabel("Name").fill("Recruiter");
  await form.getByLabel("Email").fill("recruiter@example.com");
  await form.getByLabel("Message").fill("We'd like to talk about an AI Engineer role.");
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText("Message sent successfully!")).toBeVisible();

  status = 500;
  await form.getByLabel("Name").fill("Recruiter");
  await form.getByLabel("Email").fill("recruiter@example.com");
  await form.getByLabel("Message").fill("Second try while the mail service is down.");
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText("Failed to send message.")).toBeVisible();
});

test("GitHub: the five repo cards and the profile link survive a failed feed", async ({ page }) => {
  await mockGithub(page, "fail");
  await page.goto("/");
  const github = page.locator("#github");
  await github.scrollIntoViewIfNeeded();
  await expect(github.locator("h3 a")).toHaveCount(5);
  await expect(github.getByRole("link", { name: /All repositories on GitHub/ })).toBeVisible();
  await expect(github.getByText("Hover a day to see its commits.")).toHaveCount(0);
});

test("GitHub: real stack, not GitHub's guess; counts only above zero", async ({ page }) => {
  await mockGithub(page, "ok"); // smart-hospital-agent: 3 stars, 0 forks, "HTML"
  await page.goto("/");
  const card = page.locator("#github .group").filter({ has: page.getByRole("link", { name: "smart-hospital-agent" }) });
  await card.scrollIntoViewIfNeeded();
  await expect(card).toContainText("Next.js · TypeScript · Supabase");
  await expect(card).not.toContainText("HTML");
  await expect(card.locator("svg.lucide-star")).toHaveCount(1);
  await expect(card.locator("svg.lucide-git-fork")).toHaveCount(0);
  await expect(card.getByRole("link", { name: "Case study" })).toHaveAttribute("href", "/projects/smart-hospital-agent");
});

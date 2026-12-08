import { expect, test } from "@playwright/test";
import { mockChat, mockGithub, quietNetwork } from "./mocks";

test.use({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => { await quietNetwork(page); await mockGithub(page); });

const send = async (page: import("@playwright/test").Page, text: string) => {
  await page.getByRole("textbox", { name: "Chat input" }).fill(text);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
};

test("prefill, empty-submit guard, streamed answer, tool states and the offline fallback", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const chat = await mockChat(page);
  await page.goto("/");
  const input = page.getByRole("textbox", { name: "Chat input" });
  await expect(input).toHaveValue("");

  // The event every "Ask agent" button fires: it fills the box but must not send.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("wakeUpAgent", { detail: "Prefill test" })));
  await expect(input).toHaveValue("Prefill test");
  expect(chat.requests).toHaveLength(0);
  await input.fill("   ");
  await expect(page.getByRole("button", { name: "Send message", exact: true })).toBeDisabled();
  await input.press("Enter");
  expect(chat.requests).toHaveLength(0);

  await send(page, "Show me Reva AI");
  await expect(page.getByText("Mock portfolio answer.", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Tool activity" }).getByText("✓ complete", { exact: true })).toBeVisible();
  await expect(page.getByTestId("agent-metrics")).toHaveText(/complete.*FIRST TEXT \d+ms.*AVG.*tok\/s/);

  // Under the hood: the trace lists the call, its chip settles, the answer names the model that wrote it.
  await expect(page.getByLabel("Request trace").getByText("▸ get_live_demo()", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Agent tools" }).getByRole("listitem").filter({ hasText: "get_live_demo()" })).toContainText("complete");
  await expect(page.locator("#agent").getByText("gpt-oss-20b", { exact: true })).toBeVisible();

  for (const [scenario, label] of [["tool-error", "× failed"], ["interrupted", "· interrupted"]] as const) {
    chat.scenario = scenario;
    await send(page, `Test ${scenario}`);
    await expect(page.getByRole("list", { name: "Tool activity" }).last().getByText(label, { exact: true })).toBeVisible();
  }

  chat.scenario = "error";
  await send(page, "Test API error");
  await expect(page.locator("#agent [role=alert]").filter({ hasText: "agent is offline" })).toBeVisible();
  await expect(page.getByTestId("agent-metrics")).toContainText("error · FIRST TEXT --");
  await expect(page.getByTestId("agent-metrics")).not.toContainText("tok/s");

  // The daily cap names itself, so a visitor knows to come back tomorrow or reach out directly.
  Object.assign(chat, { status: 429, error: "The AI agent has reached today's limit." });
  await send(page, "Test daily cap");
  await expect(page.locator("#agent [role=alert]").filter({ hasText: "reached today's limit" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("model-written tables, <br>, lists and long tokens stay inside the answer bubble", async ({ page }) => {
  const chat = await mockChat(page);
  chat.scenario = "markdown";
  await page.goto("/");
  await send(page, "Compare your public repos");
  const answer = page.locator("#agent .agent-md").last();
  await expect(answer.locator("table")).toBeVisible();

  await expect(answer).not.toContainText("<br>");
  expect(await answer.locator("td br").count()).toBeGreaterThan(0);
  await expect(answer.locator("ul > li").first()).toHaveCSS("list-style-type", "disc");
  await expect(answer.locator("th").first()).toHaveCSS("text-align", "start");
  await expect(answer.getByRole("link", { name: "GitHub" })).toHaveAttribute("rel", "noopener noreferrer");

  const fit = await answer.evaluate((md) => {
    const bubble = md.parentElement!.getBoundingClientRect();
    const column = md.closest('[class*="lg:col-span-8"]')!.getBoundingClientRect();
    const table = md.querySelector("table")!.parentElement!.getBoundingClientRect(); // the scroll wrapper
    const long = [...md.querySelectorAll("p")].at(-1)!;
    return { tableInBubble: table.right <= bubble.right + 1, bubbleInColumn: bubble.right <= column.right + 1, longWraps: long.scrollWidth <= long.clientWidth + 1, pageFits: document.documentElement.scrollWidth <= innerWidth };
  });
  expect(fit).toEqual({ tableInBubble: true, bubbleInColumn: true, longWraps: true, pageFits: true });
});

test("answer-style tabs send the mode with the question", async ({ page }) => {
  const chat = await mockChat(page);
  await page.goto("/");
  const star = page.locator("#agent").getByRole("button", { name: "STAR", exact: true });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await page.locator("#agent").getByRole("button", { name: /too slow for production/ }).click();
  await expect.poll(() => chat.requests.length).toBe(1);
  expect(chat.requests[0].mode).toBe("star");
});

test("a recruiter's email sends them the conversation", async ({ page }) => {
  await mockChat(page);
  let transcript: { email?: string; messages?: { role: string }[] } | null = null;
  await page.route("**/api/chat/transcript", async (r) => {
    transcript = r.request().postDataJSON();
    await r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("/");
  await send(page, "What did you build at LTTS?");
  await expect(page.getByText("Mock portfolio answer.", { exact: true })).toBeVisible();
  await page.getByLabel("Want Taaqib to follow up?").fill("recruiter@example.com");
  await page.getByRole("button", { name: "Send conversation" }).click();
  await expect(page.locator("#agent").getByRole("status")).toContainText("Sent.");
  expect(transcript).toMatchObject({ email: "recruiter@example.com" });
  expect(transcript!.messages!.some((m) => m.role === "user")).toBe(true);
});

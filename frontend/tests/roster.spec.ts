import { test, expect } from "@playwright/test";
import agents from "../../docs/design/agents.json" with { type: "json" };

test("all bundled opponents can be browsed through outage and recovery", async ({ page }) => {
  const requests: string[] = [];
  let status = 404;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  page.on("request", request => requests.push(new URL(request.url()).pathname));
  await page.route("**/ready", async route => { await pending; await route.fulfill({ status, contentType: "text/html", body: status === 200 ? "<html></html>" : "" }); });
  const game = { opponent: "pip", moves: ["e2e4"] };
  await page.addInitScript(game => {
    const key = "chesscape:/:agents";
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ version: 1, value: { game } }));
    }
  }, game);
  await page.goto("/#agents");
  const buttons = page.locator(".people button");
  await expect(buttons).toHaveCount(12);
  await expect(page.locator(".availability")).toContainText("Checking");
  await expect(page.getByRole("button")).toHaveCount(12);
  release();
  await expect(page.locator(".availability")).toContainText("unavailable");
  for (const [index, agent] of agents.entries()) {
    const button = buttons.nth(index);
    await expect(button).toHaveAttribute("data-id", agent.id);
    await expect(button).toContainText(String(agent.elo));
    await expect(button.locator("img")).toHaveAttribute("src", agent.artwork.portrait);
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const profile = page.getByRole("region", { name: "Selected profile" });
    await expect(profile.getByRole("heading", { name: agent.name + " " + agent.elo + " Elo" })).toBeVisible();
    await expect(profile).toContainText(agent.about);
    await expect(profile).toContainText(agent.intro);
    await expect(profile.locator(".agent-figure")).toHaveAttribute("src", agent.artwork.figure);
    await expect.poll(() => profile.locator(".agent-figure").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await page.getByRole("button").count()).toBe(12);
  expect(requests.filter(path => /\/(?:agents(?:\.json)?|agent\/[^/]+\/move)$/.test(path))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  status = 200;
  await page.reload();
  await expect(page.locator(".availability")).toContainText("unavailable");
  await expect(page.getByRole("button")).toHaveCount(12);
  const last = buttons.last();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  status = 204;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator(".availability")).toContainText("API available");
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(page.getByRole("button")).toHaveCount(12);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("chesscape:/:agents")!).value.game)).toEqual(game);
});

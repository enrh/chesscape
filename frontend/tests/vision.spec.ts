import { expect, test } from "@playwright/test";

test("score, perspective, settings and ended session survive navigation and reload", async ({ page }, info) => {
  const api: string[] = [];
  page.on("request", req => {
    if (/^\/(?:ready\/?$|agents(?:\/|$)|agent\/[^/]+\/move\/?$|engine\/)/.test(new URL(req.url()).pathname)) api.push(req.url());
  });
  await page.goto("/#vision");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const first = page.locator("[data-square]").first();
  const target = page.locator(".target");
  await button("Black").click();
  await expect(first).toHaveAttribute("data-square", "h1");
  await button("Random").click();
  const before = await first.getAttribute("data-square");
  await button("Flip board").click();
  const flipped = before === "h1" ? "a8" : "h1";
  await expect(first).toHaveAttribute("data-square", flipped);
  await page.getByRole("switch", { name: "Coordinates" }).click();
  const original = (await target.innerText()).trim();
  const hit = button(original);
  if (info.project.name === "mobile") await hit.tap();
  else await hit.press("Enter");
  await expect(target).not.toHaveText(original);
  await expect(page.locator(".score strong")).toHaveText("1 / 1");
  const miss = button(original);
  if (info.project.name === "mobile") await miss.tap();
  else await miss.press("Space");
  await expect(page.locator(".score strong")).toHaveText("1 / 2");
  const pending = await target.innerText();
  await page.getByRole("link", { name: "Open Board" }).click();
  await page.getByRole("link", { name: "Vision" }).click();
  await page.reload();
  await expect(target).toHaveText(pending);
  await expect(button("Random")).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("data-square", flipped);
  await expect(page.locator(".sq small")).toHaveCount(0);
  await expect(page.locator(".error")).toHaveText("Incorrect");
  await button("End session").click();
  await page.reload();
  await expect(first).toBeDisabled();
  await expect(page.locator(".score strong")).toHaveText("1 / 2");
  await button("Start session").click();
  await expect(first).toBeEnabled();
  await expect(page.locator(".score strong")).toHaveText("0 / 0");
  await button("Clear activity").click();
  await expect(button("White")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("switch", { name: "Coordinates" })).toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem("chesscape:/:vision"))).toBeNull();
  expect(api).toEqual([]);
});

test("restores a session with unexpected board fields and resets an inconsistent score", async ({ page }) => {
  await page.goto("/#vision");
  await expect(page.locator(".target")).toBeVisible();
  await page.evaluate(() => {
    const key = "chesscape:/:vision";
    const record = JSON.parse(localStorage.getItem(key)!);
    Object.assign(record.value, { target: "c5", targets: {}, hits: 1, attempts: 1, last: true });
    localStorage.setItem(key, JSON.stringify(record));
    localStorage.setItem("chesscape:/:puzzles", "unrelated");
  });
  await page.reload();
  await expect(page.locator(".target")).toHaveText("c5");
  await page.getByRole("button", { name: "c5", exact: true }).press("Enter");
  await expect(page.locator(".score strong")).toHaveText("2 / 2");
  await page.evaluate(() => {
    const key = "chesscape:/:vision";
    const record = JSON.parse(localStorage.getItem(key)!);
    record.value.last = false;
    localStorage.setItem(key, JSON.stringify(record));
  });
  await page.reload();
  await expect(page.locator(".score strong")).toHaveText("0 / 0");
  expect(await page.evaluate(() => localStorage.getItem("chesscape:/:puzzles"))).toBe("unrelated");
});

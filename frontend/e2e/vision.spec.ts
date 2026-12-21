import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test("Vision practice at " + width, async ({ page }) => {
    const remote: string[] = [];
    await page.route("**/*", route => {
      const request = route.request();
      if (["xhr", "fetch"].includes(request.resourceType()) || request.url().includes("/api/")) {
        remote.push(request.url());
        return route.abort();
      }
      return route.continue();
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./#vision");
    const board = page.getByRole("group", { name: "Chessboard" });
    const target = page.locator(".tile");
    const status = page.getByRole("status");
    const square = (s: string) => board.getByRole("button", { name: s + ", empty", exact: true });
    await expect(board.getByRole("button", { name: /empty/ })).toHaveCount(64);
    await expect(target).toHaveClass(/light/);
    await expect(target).toHaveCSS("color", "rgb(21, 21, 21)");
    await expect(target).toHaveCSS("background-color", "rgb(233, 233, 233)");
    await page.getByRole("button", { name: "Flip board" }).click();
    await expect(board.locator("button").first()).toHaveAttribute("data-square", "h1");
    await expect(square("h1").locator("sup")).toHaveText("1");
    await expect(square("a8").locator("sub")).toHaveText("a");
    const coordinate = await target.innerText();
    await square(coordinate === "a1" ? "a2" : "a1").click();
    await expect(status).toContainText("Try again");
    await expect(target).toHaveText(coordinate);
    await page.evaluate(() => { Math.random = () => 1 / 63; });
    await square(coordinate).click();
    await expect(status).toContainText("1 / 2");
    await expect(target).not.toHaveText(coordinate);
    await expect(target).toHaveClass(/dark/);
    await expect(target).toHaveCSS("color", "rgb(233, 233, 233)");
    await expect(target).toHaveCSS("background-color", "rgb(21, 21, 21)");
    const next = await target.innerText();
    const coordinates = page.getByRole("switch", { name: /Coordinates/ });
    await coordinates.click();
    await page.getByRole("link", { name: "Open Board" }).click();
    await page.getByRole("link", { name: "Vision" }).click();
    await page.reload();
    await expect(target).toHaveText(next);
    await expect(status).toContainText("Previous square correct");
    await expect(status).toContainText("1 / 2");
    await expect(board.locator("button").first()).toHaveAttribute("data-square", "h1");
    await expect(board.locator("sup,sub")).toHaveCount(0);
    await page.getByRole("button", { name: "Black", exact: true }).click();
    await page.getByRole("button", { name: "New session" }).click();
    await expect(status).toContainText("0 / 0");
    await expect(status).not.toContainText("Previous square correct");
    await expect(coordinates).toHaveAttribute("aria-checked", "false");
    const key = await page.evaluate(() => "chesscape:" + new URL(".", document.baseURI).pathname + ":");
    await page.evaluate(k => localStorage.setItem(k + "open", "other"), key);
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Clear saved activity" }).click();
    await expect(coordinates).toHaveAttribute("aria-checked", "true");
    await expect(board.locator("button").first()).toHaveAttribute("data-square", "a8");
    await expect(page.getByRole("button", { name: "White", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(k => [localStorage.getItem(k + "vision"), localStorage.getItem(k + "open")], key)).toEqual([null, "other"]);
    expect(remote).toEqual([]);
  });
}

test("shows the actual Random facing with coordinates hidden", async ({ page }) => {
  await page.goto("./#vision");
  await page.getByRole("switch", { name: /Coordinates/ }).click();
  await page.getByRole("button", { name: "Random" }).click();
  await page.evaluate(() => { Math.random = () => 0.25; });
  await page.getByRole("button", { name: "New session" }).click();
  const panel = page.locator("aside");
  const board = page.getByRole("group", { name: "Chessboard" });
  await expect(panel.getByText("Black at bottom")).toBeVisible();
  await expect(board.locator("button").first()).toHaveAttribute("data-square", "h1");
  await expect(board.locator("sup,sub")).toHaveCount(0);
  await page.getByRole("button", { name: "Flip board" }).click();
  await expect(panel.getByText("White at bottom")).toBeVisible();
  await page.reload();
  await expect(panel.getByText("White at bottom")).toBeVisible();
  await expect(board.locator("button").first()).toHaveAttribute("data-square", "a8");
  await expect(board.locator("sup,sub")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Random" })).toHaveAttribute("aria-pressed", "true");
});

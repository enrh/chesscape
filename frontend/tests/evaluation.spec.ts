import { test, expect } from "@playwright/test";

test("real production worker evaluates a non-book opening", async ({
  page,
  request,
}) => {
  for (const [extension, mime] of [
    ["js", /javascript/],
    ["wasm", /application\/wasm/],
  ] as const) {
    const response = await request.get(
      "/engine/stockfish-19-lite-single." + extension,
    );
    expect(response.headers()["content-type"]).toMatch(mime);
  }
  await page.goto("/");
  await page.locator('[data-square="a2"]').click();
  await page.locator('[data-square="a3"]').click();
  const badge = page.locator('[data-square="a3"] [data-quality]');
  await expect(badge).toHaveAttribute(
    "aria-label",
    /Excellent|Good|Inaccuracy|Mistake|Blunder/,
    { timeout: 30_000 },
  );
});

for (const [label, loss, symbol, color] of [
  ["Book", 0, "svg", "rgb(102, 204, 255)"],
  ["Excellent", 0, "!", "rgb(102, 255, 204)"],
  ["Good", 30, "svg", "rgb(233, 233, 233)"],
  ["Inaccuracy", 70, "?!", "rgb(255, 255, 102)"],
  ["Mistake", 120, "?", "rgb(255, 153, 0)"],
  ["Blunder", 300, "??", "rgb(255, 102, 102)"],
] as const) {
  test(
    label + " displays its accessible symbol at the upper right",
    async ({ page }, info) => {
      await page.route("**/engine/*.js", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `onmessage = ({data}) => {
        if(data === "uci") postMessage("uciok");
        if(data === "isready") postMessage("readyok");
        if(data.startsWith("go")) {
          postMessage("info depth 10 score cp " + (data.includes("searchmoves") ? -${loss} : 0));
          postMessage("bestmove " + (data.includes("searchmoves") ? "a2a3" : "e2e4"));
        }
      };`,
        }),
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      const book = label === "Book";
      const destination = page.locator(
        '[data-square="' + (book ? "e4" : "a3") + '"]',
      );
      await page
        .locator('[data-square="' + (book ? "e2" : "a2") + '"]')
        .click();
      await destination.click();
      const badge = destination.locator("[data-quality]");
      await expect(badge).toHaveAttribute("aria-label", label);
      if (symbol === "svg") await expect(badge.locator("svg")).toBeVisible();
      else await expect(badge).toHaveText(symbol);
      const panelBadge = page.locator(".mark [data-quality]");
      await expect(panelBadge).toHaveAttribute("data-quality", label);
      await expect(panelBadge).toHaveCSS("background-color", color);
      const current = page.getByRole("table", { name: "Move history" }).locator(".current");
      await expect(current).toHaveAccessibleName(book ? "e4" : "a3");
      await expect(current).toHaveCSS("color", color);
      for (const marker of [panelBadge, current.locator(".open-symbol")]) {
        if (symbol === "svg") await expect(marker.locator("svg")).toBeVisible();
        else await expect(marker).toHaveText(symbol);
      }
      const box = (await destination.boundingBox())!;
      const mark = (await badge.boundingBox())!;
      expect(mark.x).toBeGreaterThan(box.x + box.width / 2);
      expect(mark.y - box.y).toBeLessThan(box.height / 10);
      await expect(badge).toHaveCSS("background-color", color);
      await destination.screenshot({ path: info.outputPath(label + ".png") });
      if (book) {
        await page.locator('[data-square="e7"]').click();
        await page.locator('[data-square="e5"]').click();
        await expect(current).toHaveAccessibleName("e5");
        await page.getByRole("switch", { name: "Move evaluation" }).click();
        await expect(current).toHaveCount(0);
        await expect(panelBadge).toHaveCount(0);
      }
    },
  );
}

for (const action of [
  "Move evaluation",
  "Reset board",
  "Clear activity",
  "exit",
]) {
  test(action + " cancels active analysis", async ({ page }) => {
    await page.route("**/engine/*.js", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: "onmessage = () => {};",
      }),
    );
    await page.addInitScript(() => {
      const Native = Worker;
      window.Worker = class extends Native {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options);
          document.documentElement.dataset.worker = "active";
        }
        terminate() {
          document.documentElement.dataset.worker = "terminated";
          super.terminate();
        }
      };
    });
    await page.goto("/");
    await page.locator('[data-square="a2"]').click();
    await page.locator('[data-square="a3"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-worker", "active");
    if (action === "exit")
      await page.evaluate(() => {
        location.hash = "vision";
      });
    else
      await page
        .getByRole(action === "Move evaluation" ? "switch" : "button", {
          name: action,
        })
        .click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-worker",
      "terminated",
    );
    await expect(page.locator("[data-quality]")).toHaveCount(0);
  });
}

test("missing score reports unavailable and permits the next move", async ({
  page,
}) => {
  await page.route("**/engine/*.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `onmessage = ({data}) => {
      if (data === "uci") postMessage("uciok");
      if (data === "isready") postMessage("readyok");
      if (data.startsWith("go")) postMessage("bestmove a2a3");
    };`,
    }),
  );
  await page.goto("/");
  await page.locator('[data-square="a2"]').click();
  await page.locator('[data-square="a3"]').click();
  await expect(
    page.getByText("Move evaluation unavailable.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-quality]")).toHaveCount(0);
  await page.locator('[data-square="e7"]').click();
  await page.locator('[data-square="e5"]').click();
  await expect(
    page.getByRole("cell", { name: "e5", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-square="e5"] img')).toBeVisible();
});

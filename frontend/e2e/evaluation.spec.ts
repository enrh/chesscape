import { test, expect, type Page } from "@playwright/test";
async function play(page: Page, move: string) {
  for (const square of [move.slice(0, 2), move.slice(2)])
    await page.locator('[data-square="' + square + '"]').click();
}
test("real local worker labels a non-book move with local JS and WASM", async ({
  page,
  request,
  baseURL,
  context,
}) => {
  const origin = new URL(baseURL!).origin;
  const unexpected: string[] = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin && !url.pathname.includes("/api/"))
      return route.continue();
    unexpected.push(url.href);
    return route.abort();
  });
  for (const [ext, mime] of [
    ["js", "javascript"],
    ["wasm", "application/wasm"],
  ]) {
    const response = await request.head(
      "./engine/stockfish-19-lite-single." + ext,
    );
    expect(response.headers()["content-type"]).toContain(mime);
  }
  await page.goto("./");
  await play(page, "a2a3");
  await expect(page.locator(".destination .quality")).toHaveAccessibleName(
    /Excellent|Good|Inaccuracy|Mistake|Blunder/,
    { timeout: 20000 },
  );
  expect(unexpected).toEqual([]);
});
test("book badge stays upper right on flip and clears with evaluation or rules disabled", async ({
  page,
}) => {
  await page.goto("./");
  await play(page, "e2e4");
  for (let i = 0; i < 2; i++) {
    const square = page.locator('[data-square="e4"]');
    const mark = square.getByRole("img", { name: "Book" });
    await expect(mark).toBeVisible();
    const a = (await mark.boundingBox())!,
      b = (await square.boundingBox())!;
    expect(a.x).toBeGreaterThan(b.x + b.width / 2);
    expect(a.y).toBeLessThan(b.y + b.height / 3);
    await expect(page.getByRole("table")).toContainText("Book");
    await page.getByRole("button", { name: "Flip board" }).click();
  }
  const toggle = page.getByRole("switch", { name: "Move evaluation" });
  await toggle.click();
  await expect(page.locator(".quality")).toHaveCount(0);
  await toggle.click();
  await page.getByRole("switch", { name: "Validate moves" }).click();
  await expect(page.locator(".quality")).toHaveCount(0);
});
test("engine load failure keeps legal play available", async ({ page }) => {
  await page.route("**/engine/*.js", (route) => route.abort());
  await page.goto("./");
  await play(page, "a2a3");
  await expect(page.getByText("Move evaluation unavailable.")).toBeVisible();
  await play(page, "a7a6");
  await expect(page.getByRole("table")).toContainText("a6");
});
test("each classification has its named panel label, colored symbol and accessible board badge", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.clear();
    class ScriptedWorker {
      onmessage?: (e: { data: string }) => void;
      terminate() {}
      postMessage(command: string) {
        const emit = (data: string) =>
          queueMicrotask(() => this.onmessage?.({ data }));
        if (command === "uci") emit("uciok");
        if (command === "isready") emit("readyok");
        if (command.startsWith("go ")) {
          emit(
            "info depth 10 score cp " +
              (command.includes("searchmoves")
                ? -Number(document.body.dataset.loss)
                : 0),
          );
          emit("bestmove a2a3");
        }
      }
    }
    Object.defineProperty(window, "Worker", {
      value: ScriptedWorker,
      configurable: true,
    });
  });
  for (const [quality, loss] of [
    ["Book", 0],
    ["Excellent", 15],
    ["Good", 16],
    ["Inaccuracy", 51],
    ["Mistake", 101],
    ["Blunder", 201],
  ] as const) {
    await page.goto("./");
    await page.locator("body").evaluate((el, n) => {
      el.dataset.loss = String(n);
    }, loss);
    await play(page, quality === "Book" ? "e2e4" : "a2a3");
    const badge = page.locator(".destination .quality");
    await expect(badge).toHaveAccessibleName(quality);
    await expect(page.getByRole("table")).toContainText(quality);
    await expect(badge.locator("use")).toHaveAttribute(
      "href",
      "#i-" + quality.toLowerCase(),
    );
    expect(
      await badge.evaluate((el, name) => {
        const sample = document.createElement("span");
        sample.style.color = "var(--" + name.toLowerCase() + ")";
        el.append(sample);
        const same =
          getComputedStyle(sample).color === getComputedStyle(el).color;
        sample.remove();
        return same;
      }, quality),
    ).toBe(true);
  }
});
test("reset and navigation terminate an outstanding worker", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class HangingWorker {
      postMessage() {
        document.body.dataset.search = "pending";
      }
      terminate() {
        document.body.dataset.search = "terminated";
      }
    }
    Object.defineProperty(window, "Worker", { value: HangingWorker });
  });
  await page.goto("./");
  for (const action of ["reset", "navigate"]) {
    await play(page, "a2a3");
    await expect(page.locator("body")).toHaveAttribute(
      "data-search",
      "pending",
    );
    if (action === "reset") {
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: "Reset board" }).click();
    } else await page.getByRole("link", { name: "Vision" }).click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-search",
      "terminated",
    );
    await expect(page.locator(".quality")).toHaveCount(0);
  }
});

test("presentation changes preserve pending and completed non-book analysis", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let count = 0;
    class PausedWorker extends Worker {
      constructor(url: URL | string, options?: WorkerOptions) {
        super(url, options);
        document.body.dataset.workers = String(++count);
      }
      override postMessage(command: string) {
        if (command === "uci") {
          window.addEventListener(
            "resume-analysis",
            () => super.postMessage(command),
            { once: true },
          );
        } else super.postMessage(command);
      }
    }
    window.Worker = PausedWorker;
  });
  await page.goto("./");
  await play(page, "a2a3");
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-workers", "1");
  async function changePresentation() {
    await page.getByRole("button", { name: "Flip board" }).click();
    await page.getByRole("switch", { name: "Coordinates" }).click();
    await expect(body).toHaveAttribute("data-workers", "1");
  }
  await changePresentation();
  await page.evaluate(() => window.dispatchEvent(new Event("resume-analysis")));
  const badge = page.locator(".destination .quality");
  await expect(badge).toBeVisible();
  const label = await badge.getAttribute("aria-label");
  await changePresentation();
  await expect(badge).toHaveAccessibleName(label!);
});

for (const width of [320, 1440])
  test(
    "latest evaluation remains visible in a long history at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("./");
      await play(page, "e2e4");
      await page.evaluate(() => {
        const key =
          "chesscape:" + new URL(".", document.baseURI).pathname + ":open";
        const saved = JSON.parse(localStorage.getItem(key)!);
        saved.moves =
          "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 b1d2 a7a6 c4b3 c5a7 h2h3 h7h6 f1e1".split(
            " ",
          );
        localStorage.setItem(key, JSON.stringify(saved));
      });
      await page.reload();
      async function latestVisible() {
        await expect(
          page.locator(".history tr:last-child .quality"),
        ).toBeVisible();
        await expect
          .poll(() =>
            page
              .locator(".history")
              .evaluate(
                (el) =>
                  el.scrollTop > 0 &&
                  el.scrollHeight - el.clientHeight - el.scrollTop < 2,
              ),
          )
          .toBe(true);
      }
      await latestVisible();
      await page.locator(".history").evaluate((el) => {
        el.scrollTop = 0;
      });
      await play(page, "c8g4");
      await latestVisible();
    },
  );

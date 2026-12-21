import { expect, test, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

test.use({ hasTouch: true });

const scripted = (...args: string[]) =>
  execFileSync("../tests/deployment/compose-test", args);
const square = (page: Page, name: string) =>
  page.locator('[data-square="' + name + '"]');
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("chesscape:/:agents")!));
const board = (page: Page) =>
  page
    .locator("[data-square]")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("aria-label")));

async function capture(page: Page, name: string) {
  const output = process.env.QUALIFICATION_VIEWS;
  if (output) {
    mkdirSync(output, { recursive: true });
    // Let Chromium finish the native tap highlight and the board move before capture.
    await page.waitForTimeout(300);
    await page.screenshot({
      path: output + "/" + name + ".png",
      fullPage: true,
      animations: "disabled",
    });
  }
}

for (const [site, url] of [
  ["static", process.env.STATIC_URL!],
  ["compose", process.env.COMPOSE_URL!],
]) {
  for (const width of [1280, 320])
    test.describe(site + " at " + width, () => {
      test.use({ isMobile: width === 320, hasTouch: width === 320 });
      test(
        site + " modes and assets at " + width,
        async ({ page, request }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(url);
          await expect(page.getByText("Ready for offline use")).toBeVisible();
          for (const mode of ["open-board", "puzzles", "vision", "agents"]) {
            await page.goto(url + "#" + mode);
            const title =
              mode === "open-board"
                ? "Open Board"
                : mode[0].toUpperCase() + mode.slice(1);
            await expect(
              page.getByRole("heading", { level: 1, name: title }),
            ).toBeVisible();
            if (width === 320 && mode === "open-board") {
              await square(page, "e2").tap();
              await square(page, "e4").tap();
              await expect(square(page, "e4")).toHaveAccessibleName(
                "e4, White pawn",
              );
            }
            if (mode === "agents") {
              await expect(page.locator(".agent-roster")).toBeVisible();
              await expect(
                page.getByText(
                  site === "static" ? "API unavailable" : "Choose an opponent",
                  { exact: true },
                ),
              ).toBeVisible();
              if (site === "static")
                await expect(page.locator(".agent-roster button")).toHaveCount(
                  12,
                );
            } else await expect(page.locator("[data-square]")).toHaveCount(64);
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBe(width);
            await capture(page, site + "-" + width + "-" + mode);
            if (mode === "agents" && site === "compose") {
              await page
                .getByRole("button", { name: /^Pip Target Elo/ })
                .click();
              await button(page, "Select Pip").click();
              await button(page, "Start with Pip").click();
              await square(page, "e2").click();
              await square(page, "e4").click();
              await expect(page.locator("blockquote")).toBeVisible();
              await capture(page, site + "-" + width + "-play");
            }
          }
          const inventory = await (
            await request.get(url + "inventory.json")
          ).json();
          for (const [path, hash] of Object.entries(inventory.assets)) {
            if (!path.startsWith("notices/") && !path.startsWith("sources/"))
              continue;
            const response = await request.get(url + path);
            expect(response.ok(), path).toBe(true);
            expect(
              createHash("sha256")
                .update(await response.body())
                .digest("hex"),
              path,
            ).toBe(hash);
          }
        },
      );
    });
}

test("a stopped API preserves the turn until an explicit retry after restart", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const puzzles: { id: string; rating: number }[] = JSON.parse(
    readFileSync("../puzzles.json", "utf8"),
  );
  const eligible = puzzles.filter((p) => p.rating <= 550);
  const roll =
    (eligible.findIndex((p) => p.id === "haGiN") + 0.5) / eligible.length;
  await page.addInitScript((r) => {
    Math.random = () => r;
  }, roll);
  let posts = 0;
  page.on("request", (req) => {
    if (req.method() === "POST") posts++;
  });
  await page.goto(process.env.COMPOSE_URL! + "#agents");
  await page.getByRole("button", { name: /^Pip Target Elo/ }).click();
  await button(page, "Select Pip").click();
  await button(page, "Start with Pip").click();
  await square(page, "e2").click();
  await square(page, "e4").click();
  await expect(page.getByText(/in progress/).first()).toBeVisible();
  const before = await saved(page);
  const snapshot = await board(page);
  expect(before.moves).toEqual(["e2e4"]);
  expect(snapshot).toContain("e4, White pawn");
  scripted("stop", "-t", "0", "api");
  try {
    await expect(page.getByText("API unavailable")).toBeVisible({
      timeout: 40000,
    });
    await expect(page.locator(".agent-roster button")).toHaveCount(12);
    await expect(page.locator(".board")).toHaveCount(0);
    for (const mode of ["open-board", "puzzles", "vision"]) {
      await page.goto(process.env.COMPOSE_URL! + "#" + mode);
      if (mode === "open-board") {
        await square(page, "e2").tap();
        await square(page, "e4").tap();
        await expect(page.getByRole("table")).toContainText("e4");
      } else if (mode === "puzzles") {
        await expect(page.locator("aside small")).toContainText("haGiN");
        await square(page, "d4").tap();
        await square(page, "g7").tap();
        await expect(
          page.getByRole("heading", { name: "Puzzle solved" }),
        ).toBeVisible();
      } else {
        await square(page, await page.locator(".tile").innerText()).tap();
        await expect(page.getByRole("status")).toContainText("1 / 1");
      }
    }
    expect(await saved(page)).toEqual(before);
    await page.goto(process.env.COMPOSE_URL! + "#agents");
    await expect(page.getByText("API unavailable")).toBeVisible({
      timeout: 12000,
    });
  } finally {
    scripted("start", "api");
    await expect
      .poll(
        async () =>
          (await request.get(process.env.COMPOSE_URL! + "api/agents")).status(),
        { timeout: 30000 },
      )
      .toBe(200);
  }
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await button(page, "Resume Pip").click();
  await expect.poll(() => board(page)).toEqual(snapshot);
  expect(await saved(page)).toEqual(before);
  expect(posts).toBe(1);
  await button(page, "Retry turn").click();
  await expect(page.getByRole("heading", { name: "Your move" })).toBeVisible({
    timeout: 20000,
  });
  const after = await saved(page);
  expect(after.moves).toHaveLength(2);
  const game = new Chess();
  for (const move of after.moves) game.move(move);
  expect(after.moves[0]).toBe("e2e4");
  expect(posts).toBe(2);
  const next = game.moves({ verbose: true })[0];
  await square(page, next.from).click();
  await square(page, next.to).click();
  await expect
    .poll(async () => (await saved(page)).moves.length, { timeout: 20000 })
    .toBe(4);
  expect(posts).toBe(3);

  const records = () =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.entries(localStorage).filter(([key]) =>
          key.startsWith("chesscape:/:"),
        ),
      ),
    );
  const expected = await records();
  expect(Object.keys(expected)).toHaveLength(4);
  await page.reload();
  expect(await records()).toEqual(expected);
  for (const mode of ["agents", "vision", "puzzles", "open-board"]) {
    await page.goto(process.env.COMPOSE_URL! + "#" + mode);
    if (mode !== "agents") page.once("dialog", (dialog) => dialog.accept());
    await button(page, "Clear saved activity").click();
    delete expected["chesscape:/:" + (mode === "open-board" ? "open" : mode)];
    await expect.poll(records).toEqual(expected);
  }
});

// Observe the unmodified HTTP response on a second reader. The delayed ASGI
// close leaves time to inspect durable state after result delivery but before EOF.
test("all scripted opponents stream a legal reply and commit only after close", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    Object.assign(window, { resultSnapshots: [] });
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      if (String(args[0]).endsWith("/move")) {
        const reader = response.clone().body!.getReader();
        void (async () => {
          let wire = "";
          const decoder = new TextDecoder();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            wire += decoder.decode(value, { stream: true });
            if (
              wire
                .split("\n")
                .slice(0, -1)
                .some((line) => JSON.parse(line).event === "result")
            ) {
              const record = JSON.parse(
                localStorage.getItem("chesscape:/:agents")!,
              );
              (
                window as unknown as { resultSnapshots: string[][] }
              ).resultSnapshots.push(record.moves);
              break;
            }
          }
          reader.releaseLock();
        })();
      }
      return response;
    };
  });
  await page.goto(process.env.COMPOSE_URL! + "#agents");
  const profiles: { name: string }[] = await (
    await page.request.get(process.env.COMPOSE_URL! + "api/agents")
  ).json();
  expect(profiles).toHaveLength(12);
  for (const [index, { name }] of profiles.entries()) {
    await page
      .getByRole("button", { name: new RegExp("^" + name + " Target Elo") })
      .click();
    await button(page, "Select " + name).click();
    await button(page, "Start with " + name).click();
    if (index) await button(page, "Replace game").click();
    await square(page, "e2").click();
    await square(page, "e4").click();
    await expect(page.getByText(/in progress/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your move" })).toBeVisible({
      timeout: 20000,
    });
    const record = await saved(page);
    expect(record.moves).toHaveLength(2);
    const position = new Chess();
    for (const move of record.moves) position.move(move);
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { resultSnapshots: string[][] }
        ).resultSnapshots.at(-1),
      ),
    ).toEqual(["e2e4"]);
    await expect(page.locator("blockquote")).toHaveText(record.lastObservation);
    await expect(page.getByText("Legal move lookup completed")).toBeVisible();
    const engine = page.getByText("Stockfish analysis completed");
    if (index < 4) await expect(engine).toHaveCount(0);
    else await expect(engine).toBeVisible();
    await button(page, "Opponent roster").click();
  }
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { resultSnapshots: string[][] }).resultSnapshots
          .length,
    ),
  ).toBe(12);
});

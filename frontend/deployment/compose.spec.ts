import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
import { Chess } from "chess.js";
const compose = (...args: string[]) => {
  if (process.env.CHESSCAPE_SCRIPTED !== "1")
    throw Error("Scripted stack required");
  execFileSync(
    fileURLToPath(new URL("../../deploy/compose", import.meta.url)),
    args,
  );
};
test.beforeAll(() => {
  execFileSync(
    fileURLToPath(new URL("../../deploy/require-scripted", import.meta.url)),
  );
});
const control = (page: Page, action: string) =>
  page.locator(`[data-action="${action}"]`);
const square = (page: Page, id: string) =>
  page.locator(`[data-square="${id}"]`);
const move = async (page: Page, uci: string) => {
  await square(page, uci.slice(0, 2)).click();
  await square(page, uci.slice(2, 4)).click();
  if (uci.length === 5) await page.locator(`[data-promotion="${uci}"]`).click();
};
const history = (page: Page): Promise<string[]> =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("chesscape:/:agents")!).value.game.moves,
  );
async function start(page: Page) {
  await page.goto("/#agents");
  await page.locator('[data-id="patch"]').click();
  await control(page, "start").click();
}
async function screenshot(page: Page, name: string) {
  const dir = process.env.CHESSCAPE_SCREENSHOTS;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: dir + "/" + name + ".png" });
  }
}
test("streaming turns, provider failure, cancellation and real outage recovery", async ({
  page,
  request,
}) => {
  let posts = 0;
  page.on("request", (req) => {
    if (req.method() === "POST") posts++;
  });
  await start(page);
  await move(page, "e2e4");
  await expect(page.getByText("Checked legal moves")).toBeVisible();
  expect(await history(page)).toEqual(["e2e4"]);
  await control(page, "commentary").click();
  await expect(control(page, "activity")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await control(page, "activity").click();
  await control(page, "commentary").click();
  await expect(control(page, "activity")).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(
    page.getByText("The pieces are ready for a fight."),
  ).toBeVisible();
  const saved = await history(page);
  expect(saved).toHaveLength(2);
  const board = new Chess();
  for (const m of saved) board.move(m);
  const next = board.moves({ verbose: true })[0].lan;
  compose("exec", "-T", "api", "touch", "/tmp/chesscape-scripted-error-once");
  await move(page, next);
  await expect(control(page, "retry")).toBeVisible();
  expect((await request.get("/ready")).status()).toBe(204);
  expect(await history(page)).toEqual([...saved, next]);
  expect(posts).toBe(2);
  await control(page, "retry").click();
  await expect.poll(() => history(page)).toHaveLength(4);
  await control(page, "activity").click();
  board.move(next);
  board.move((await history(page))[3]);
  await move(page, board.moves({ verbose: true })[0].lan);
  await expect(page.getByText("Checked legal moves")).toBeVisible();
  await control(page, "reset").click();
  await control(page, "cancel").click();
  expect(await history(page)).toHaveLength(5);
  await control(page, "reset").click();
  await control(page, "replace").click();
  await page.waitForTimeout(3500);
  expect(await history(page)).toEqual([]);
  // The periodic readiness timer starts on mount. Finish the outage probe
  // inside its first 15 seconds so only the interrupted stream can trigger it.
  const mounted = Date.now();
  await page.reload();
  await control(page, "resume").click();
  await move(page, "d2d4");
  await expect(page.getByText("Checked legal moves")).toBeVisible();
  await expect(square(page, "d4")).toHaveAttribute(
    "aria-label",
    "d4 white pawn",
  );
  const probe = page.waitForRequest(
    (req) => new URL(req.url()).pathname === "/ready",
    { timeout: 5000 },
  );
  compose("stop", "-t", "0", "api");
  await probe;
  expect(Date.now() - mounted).toBeLessThan(15000);
  await expect(page.locator(".availability")).toContainText("unavailable");
  expect(await history(page)).toEqual(["d2d4"]);
  await expect(page.getByRole("button")).toHaveCount(12);
  await expect(page.locator(".people button img")).toHaveCount(12);
  expect(
    await page
      .locator(".people img")
      .evaluateAll((imgs) =>
        imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0),
      ),
  ).toBeTruthy();
  await screenshot(page, "compose-outage");
  await page.goto("/#open");
  await move(page, "e2e4");
  await expect(square(page, "e4")).toHaveAttribute(
    "aria-label",
    "e4 white pawn",
  );
  await page.goto("/#vision");
  await square(
    page,
    (await page.locator(".target").innerText()).trim(),
  ).click();
  await expect(page.locator(".score strong")).toHaveText("1 / 1");
  await page.goto("/#puzzles");
  const id = await page.locator(".panel code").first().innerText();
  const puzzles = JSON.parse(
    readFileSync(new URL("../../puzzles.json", import.meta.url), "utf8"),
  );
  const puzzle = puzzles.find((p: { id: string }) => p.id === id);
  for (let i = 1; i < puzzle.moves.length; i += 2) {
    await move(page, puzzle.moves[i]);
    if (i + 2 < puzzle.moves.length)
      await expect(
        page.getByText("replies automatically", { exact: false }),
      ).toHaveCount(0);
  }
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.goto("/#agents");
  await expect(page.locator(".availability")).toContainText("unavailable");
  compose("start", "api");
  await expect
    .poll(async () => (await request.get("/ready")).status(), {
      timeout: 30000,
    })
    .toBe(204);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator('[data-id="patch"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(control(page, "resume")).toContainText("Patch");
  await control(page, "resume").click();
  await expect(square(page, "d4")).toHaveAttribute(
    "aria-label",
    "d4 white pawn",
  );
  expect(await history(page)).toEqual(["d2d4"]);
  expect(posts).toBe(5);
  await screenshot(page, "compose-resume");
  await control(page, "retry").click();
  await expect.poll(() => history(page)).toHaveLength(2);
  expect(posts).toBe(6);
  const resumed = new Chess();
  for (const m of await history(page)) resumed.move(m);
  await move(page, resumed.moves({ verbose: true })[0].lan);
  await expect.poll(() => history(page)).toHaveLength(4);
  expect(posts).toBe(7);
});
for (const status of [502, 503, 504])
  test("gateway response " + status, async ({ page }) => {
    let posts = 0;
    await page.route("**/agent/*/move", (route) => {
      posts++;
      return route.fulfill({ status });
    });
    await start(page);
    await move(page, "e2e4");
    await expect(page.locator(".availability")).toContainText("unavailable");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await control(page, "resume").click();
    await expect(control(page, "retry")).toBeVisible();
    expect(posts).toBe(1);
    expect(await history(page)).toEqual(["e2e4"]);
  });

test("nginx serves a working Stockfish WASM engine", async ({ page }) => {
  const wasm = page.waitForResponse(response => response.url().endsWith(".wasm"));
  await page.goto("/");
  await move(page, "a2a3");
  const response = await wasm;
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/application\/wasm/);
  await expect(square(page, "a3").locator("[data-quality]")).toHaveAttribute(
    "aria-label", /Excellent|Good|Inaccuracy|Mistake|Blunder/, { timeout: 30_000 },
  );
});

import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { Chess } from "chess.js";
import type { Page } from "@playwright/test";
import { expect, test } from "./site";
import profiles from "../../../docs/design/assets/agents/profiles.json" with { type: "json" };

test.use({ serviceWorkers: "allow" });
const compose = (...args: string[]) =>
  execFileSync("docker", ["compose", ...args], {
    cwd: resolve(".."),
    stdio: "inherit",
  });
function control(mode: "hold" | "fail" | "success") {
  compose(
    "exec",
    "-T",
    "api",
    "sh",
    "-ec",
    'echo "$1" > /tmp/next-control && mv /tmp/next-control /tmp/agent-control',
    "_",
    mode,
  );
}
const square = (p: Page, s: string) => p.locator('[data-square="' + s + '"]');
async function capture(p: Page, name: string) {
  if (!process.env.CHESSCAPE_CAPTURES) return;
  await mkdir(process.env.CHESSCAPE_CAPTURES, { recursive: true });
  await p.evaluate(async () => {
    await document.fonts.ready;
    const board = document.querySelector(".board");
    const animations = board?.getAnimations({ subtree: true }) ?? [];
    await Promise.allSettled(
      animations
        .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
        .map((animation) => animation.finished),
    );
  });
  await p.screenshot({
    path: resolve(process.env.CHESSCAPE_CAPTURES, name + ".png"),
    fullPage: true,
  });
}
async function localModes(p: Page, label: string, mobile: boolean) {
  const nav = (name: string) =>
    p.getByRole("link", { name, exact: true }).click();
  await nav("Open Board");
  await square(p, "d2").focus();
  await p.keyboard.press("ArrowRight");
  await expect(square(p, "e2")).toBeFocused();
  await p.keyboard.press("Enter");
  if (mobile) await square(p, "e4").tap();
  else await square(p, "e4").click();
  await expect(square(p, "e4").locator(".badge")).toHaveAccessibleName("Book");
  await expect(p.locator("body")).toHaveCSS(
    "background-color",
    "rgb(21, 21, 21)",
  );
  await expect(square(p, "e4").locator(".badge")).toHaveCSS(
    "background-color",
    "rgb(102, 204, 255)",
  );
  const board = (await p.locator(".board").boundingBox())!;
  const panel = (await p.locator("aside").boundingBox())!;
  expect(
    mobile
      ? panel.y >= board.y + board.height
      : panel.x >= board.x + board.width,
  ).toBe(true);
  await capture(p, label + "-open");
  await nav("Vision");
  await square(p, "d4").click();
  await expect(p.locator(".score")).toHaveText("1 / 1");
  await capture(p, label + "-vision");
  await nav("Puzzles");
  await expect(square(p, "a3")).toHaveAccessibleName("a3, black queen");
  for (const s of ["a3", "c1"]) await square(p, s).click();
  await expect(square(p, "d1")).toHaveAccessibleName("d1, white rook");
  await capture(p, label + "-puzzles");
  await p.reload();
  await expect(square(p, "d1")).toHaveAccessibleName("d1, white rook");
  await nav("Vision");
  await expect(p.locator(".score")).toHaveText("1 / 1");
  await nav("Open Board");
  await expect(square(p, "e4")).toHaveAccessibleName("e4, white pawn");
  await nav("Agents");
}
async function roster(p: Page) {
  await expect(p.getByRole("article")).toHaveCount(12);
  await expect(p.getByRole("button")).toHaveCount(0);
  for (const profile of profiles) {
    const art = p
      .getByRole("article")
      .filter({
        has: p.getByRole("heading", { name: profile.name, exact: true }),
      })
      .locator("img");
    await expect(art).toHaveAttribute(
      "src",
      "./assets/agents/" + profile.id + "-portrait.png",
    );
    await expect
      .poll(() => art.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
}

test("Pages offline roster and continuous local sessions", async ({
  page,
  site,
  context,
}, info) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto(site + "#agents");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await roster(page);
  const label = "pages-" + info.project.name;
  await capture(page, label + "-roster");
  await localModes(page, label, info.project.name === "mobile");
  await roster(page);
});

test("@compose real proxy streams, retries and recovers an interrupted turn", async ({
  page,
}, info) => {
  test.skip(
    process.env.CHESSCAPE_CONTROLLED !== "1",
    "Run through tests/acceptance.sh",
  );
  test.setTimeout(120000);
  const origin = "http://127.0.0.1:" + process.env.WEB_PORT;
  const label = "compose-" + info.project.name;
  const posts: { url: string; body: string | null }[] = [];
  const requestFor = (moves: string[]) => ({
    url: origin + "/api/agent/axiom/move",
    body: JSON.stringify({ moves }),
  });
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push({ url: r.url(), body: r.postData() });
  });
  const save = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("chesscape:/:agents")!).value,
    );
  const placement = () =>
    page
      .locator("[data-square]")
      .evaluateAll((cells) => cells.map((c) => c.getAttribute("aria-label")));
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const progress = () =>
    expect(
      page
        .locator(".event")
        .filter({ hasText: "Stockfish" })
        .filter({ hasText: "Complete" }),
    ).toBeVisible();
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  const container = execFileSync("docker", ["compose", "ps", "-q", "api"], {
    cwd: resolve(".."),
    encoding: "utf8",
  }).trim();
  expect(
    execFileSync(
      "docker",
      [
        "inspect",
        "--format",
        "{{.Config.Image}} {{json .Config.Cmd}}",
        container,
      ],
      { encoding: "utf8" },
    ).trim(),
  ).toBe(
    process.env.COMPOSE_PROJECT_NAME +
      '-controlled ["python","-m","uvicorn","controlled:app","--host","0.0.0.0","--port","8000","--no-access-log"]',
  );
  await page.goto(origin + "/#agents");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  control("hold");
  await button("Play Axiom").click();
  for (const s of ["e2", "e4"]) await square(page, s).click();
  await progress();
  const pending = await save();
  const board = await placement();
  expect(pending.game.moves).toEqual(["e2e4"]);
  await capture(page, label + "-progress");
  control("fail");
  await expect(
    page.getByText("Reply interrupted. Your move is saved."),
  ).toBeVisible();
  expect(await save()).toEqual(pending);
  expect(await placement()).toEqual(board);
  const firstRequest = requestFor(pending.game.moves);
  expect(posts).toEqual([firstRequest]);
  control("success");
  await button("Retry").click();
  await expect(page.getByRole("heading", { name: "Your turn" })).toBeVisible();
  expect(posts).toEqual([firstRequest, firstRequest]);
  const moves = (await save()).game.moves as string[];
  expect(moves).toHaveLength(2);
  expect(moves[0]).toBe("e2e4");
  const chess = new Chess();
  moves.forEach((m) => chess.move(m));
  const tools = page.getByRole("switch", { name: "Show tool activity" });
  const commentary = page.getByRole("switch", { name: "Agent commentary" });
  await tools.uncheck();
  await expect(page.locator(".event")).toHaveCount(0);
  await expect(page.locator(".quote")).toBeVisible();
  await tools.check();
  await commentary.uncheck();
  await progress();
  await expect(page.locator(".quote")).toHaveCount(0);
  const next = chess.moves({ verbose: true })[0];
  control("hold");
  for (const s of [next.from, next.to]) await square(page, s).click();
  await progress();
  const interrupted = await save();
  const position = await placement();
  expect(interrupted.game.moves).toEqual([...moves, next.lan]);
  compose("kill", "api");
  await roster(page);
  expect(await save()).toEqual(interrupted);
  await localModes(page, label, info.project.name === "mobile");
  await roster(page);
  expect(await save()).toEqual(interrupted);
  compose("up", "-d", "--no-build", "--wait", "api");
  control("hold");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(button("Resume Axiom")).toBeVisible();
  const nextRequest = requestFor(interrupted.game.moves);
  expect(posts).toEqual([firstRequest, firstRequest, nextRequest]);
  await button("Resume Axiom").click();
  await progress();
  expect(await placement()).toEqual(position);
  expect(await save()).toEqual(interrupted);
  expect(posts).toEqual([firstRequest, firstRequest, nextRequest, nextRequest]);
  control("success");
  await expect(page.getByRole("heading", { name: "Your turn" })).toBeVisible();
  const final = (await save()).game.moves as string[];
  expect(final.slice(0, -1)).toEqual(interrupted.game.moves);
  chess.move(next);
  chess.move(final.at(-1)!);
  expect(posts).toHaveLength(4);
});

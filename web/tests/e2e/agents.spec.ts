import { test, expect } from "./site";
import type { Page } from "@playwright/test";
import { Chess } from "chess.js";
import profiles from "../../../docs/design/assets/agents/profiles.json" with { type: "json" };

const roster = profiles.map(({ id, name, elo, intro, about }) => ({
  id,
  name,
  elo,
  intro,
  about,
}));
async function service(page: Page) {
  const state = {
    available: true,
    fail: false,
    paths: [] as string[],
    hold: null as Promise<void> | null,
    histories: [] as string[][],
  };
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.split("/api/")[1];
    const post = route.request().method() === "POST";
    if (post) {
      state.paths.push(path);
      state.histories.push(route.request().postDataJSON().moves);
      await state.hold;
    }
    if (!state.available) return route.abort();
    const origin =
      post && state.fail
        ? process.env.AGENT_TEST_FAIL_API
        : process.env.AGENT_TEST_API;
    if (origin)
      return route.fulfill({
        response: await route.fetch({ url: new URL(path, origin).href }),
      });
    if (!post) return route.fulfill({ json: roster });
    const result = state.fail
      ? { event: "error", category: "model_unavailable" }
      : {
          event: "result",
          move: "e7e5",
          about: "Our pawns meet in the center.",
        };
    const tools =
      roster.findIndex((p) => path === "agent/" + p.id + "/move") < 4
        ? ["legal_moves"]
        : ["legal_moves", "stockfish"];
    const events = tools.flatMap((tool) =>
      ["started", "complete"].map((status) => ({
        event: "tool",
        tool,
        status,
      })),
    );
    return route.fulfill({
      contentType: "application/x-ndjson",
      body:
        [...events, result].map((event) => JSON.stringify(event)).join("\n") +
        "\n",
    });
  });
  return state;
}
async function whiteMove(page: Page) {
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
}
const save = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("chesscape:/chesscape/:agents")!).value,
  );
test("all twelve opponents take a legal turn", async ({ page, site }) => {
  test.setTimeout(120000);
  const api = await service(page);
  await page.goto(site + "#agents");
  for (const [index, p] of profiles.entries()) {
    await page
      .getByRole("button", { name: "Play " + p.name, exact: true })
      .click();
    if (index) await page.getByRole("button", { name: "Replace game" }).click();
    await whiteMove(page);
    await expect(
      page.getByRole("heading", { name: "Your turn" }),
    ).toBeVisible();
    const game = (await save(page)).game;
    expect(game.id).toBe(p.id);
    expect(api.paths[index]).toBe("agent/" + p.id + "/move");
    const events = page.locator(".event");
    const tools = index < 4 ? ["Legal moves"] : ["Legal moves", "Stockfish"];
    await expect(events).toHaveCount(tools.length * 2);
    for (const tool of tools) {
      for (const status of ["Started", "Complete"])
        await expect(
          events.filter({ hasText: tool }).filter({ hasText: status }),
        ).toHaveCount(1);
    }
    if (index === 0) {
      const showTools = page.getByRole("switch", {
        name: "Show tool activity",
      });
      await showTools.uncheck();
      await expect(events).toHaveCount(0);
      await expect(page.locator(".quote")).toBeVisible();
      await showTools.check();
      await expect(events).toHaveCount(2);
    }
    expect(game.moves).toHaveLength(2);
    const board = new Chess();
    game.moves.forEach((move: string) => board.move(move));
    expect(api.histories).toHaveLength(index + 1);
    await expect(page.locator(".quote")).toContainText(game.observation);
    await page.getByRole("button", { name: "Browse opponents" }).click();
  }
});
test("pending history survives replacement cancellation, retry and outage", async ({
  page,
  site,
}) => {
  const api = await service(page);
  api.fail = true;
  await page.goto(site + "#agents");
  await page.getByRole("button", { name: "Play Pip", exact: true }).click();
  await whiteMove(page);
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  await page.getByRole("switch", { name: "Agent commentary" }).uncheck();
  await expect(
    page.getByRole("switch", { name: "Show tool activity" }),
  ).toBeChecked();
  const pending = await save(page);
  expect(pending.game.moves).toEqual(["e2e4"]);
  await page.getByRole("button", { name: "Browse opponents" }).click();
  await page.getByRole("button", { name: "Play Patch" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  expect(await save(page)).toEqual(pending);
  await page.getByRole("button", { name: "Resume Pip" }).first().click();
  await expect(retry).toBeVisible();
  api.available = false;
  await retry.click();
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByRole("button")).toHaveCount(0);
  expect(await save(page)).toEqual(pending);
  api.available = true;
  api.fail = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const resume = page.getByRole("button", { name: "Resume Pip" }).first();
  await expect(resume).toBeVisible();
  expect(api.histories).toEqual(Array(3).fill(["e2e4"]));
  await resume.click();
  await expect(page.getByRole("heading", { name: "Your turn" })).toBeVisible();
  expect(api.histories).toEqual(Array(4).fill(["e2e4"]));
  expect((await save(page)).game.moves).toHaveLength(2);
  await expect(
    page.getByRole("switch", { name: "Agent commentary" }),
  ).not.toBeChecked();
});
test("coalesces probes and discards a delayed reply after Clear game", async ({
  page,
  site,
}) => {
  let probes = 0;
  let allowRoster!: () => void;
  const heldRoster = new Promise<void>((resolve) => {
    allowRoster = resolve;
  });
  await page.route("**/api/agents", async (route) => {
    probes++;
    await heldRoster;
    await route.fulfill({ json: roster });
  });
  let posts = 0;
  let allowReply!: () => void;
  const held = new Promise<void>((resolve) => {
    allowReply = resolve;
  });
  await page.route("**/api/agent/*/move", async (route) => {
    posts++;
    await held;
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: '{"event":"result","move":"e7e5","about":"Our pawns meet."}\n',
    });
  });
  await page.goto(site + "#agents");
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByRole("button")).toHaveCount(0);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  allowRoster();
  await page.getByRole("button", { name: "Play Pip", exact: true }).click();
  expect(probes).toBe(1);
  await whiteMove(page);
  await expect.poll(() => posts).toBe(1);
  await page.getByRole("button", { name: "Clear game" }).click();
  await page.getByRole("button", { name: "Play Patch" }).click();
  allowReply();
  await page.getByRole("button", { name: "Browse opponents" }).click();
  expect((await save(page)).game).toEqual({
    id: "patch",
    moves: [],
    observation: null,
  });
});

test("White checkmate never requests an Agent turn", async ({ page, site }) => {
  const api = await service(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/chesscape/:agents",
      JSON.stringify({
        version: 1,
        value: {
          game: {
            id: "pip",
            moves: ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6"],
            observation: null,
          },
          coordinates: true,
          flipped: false,
          commentary: true,
          tools: true,
          evaluation: false,
        },
      }),
    );
  });
  await page.goto(site + "#agents");
  await page.getByRole("button", { name: "Resume Pip" }).first().click();
  await page.locator('[data-square="h5"]').click();
  await page.locator('[data-square="f7"]').click();
  await expect(
    page.getByRole("heading", { name: "White wins by checkmate" }),
  ).toBeVisible();
  expect(api.histories).toEqual([]);
});

test("another tab can replace a pending game without receiving the old reply", async ({
  page,
  context,
  site,
}) => {
  await service(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let posted = false;
  await page.route("**/api/agent/*/move", async (route) => {
    posted = true;
    await held;
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: '{"event":"result","move":"e7e5","about":"Our pawns meet."}\n',
    });
  });
  await page.goto(site + "#agents");
  await page.getByRole("button", { name: "Play Pip", exact: true }).click();
  await whiteMove(page);
  await expect.poll(() => posted).toBe(true);
  const other = await context.newPage();
  const api = await service(other);
  await other.goto(site + "#agents");
  await other.getByRole("button", { name: "Play Axiom" }).click();
  const confirm = other.getByRole("button", { name: "Replace game" });
  await expect(confirm).toBeFocused();
  await expect(confirm).toBeInViewport();
  await confirm.click();
  await expect(
    other.getByRole("group", { name: "Agent game", exact: true }),
  ).toBeFocused();
  await expect(other.locator('[data-square="a8"]')).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Resume Axiom" }).first(),
  ).toBeVisible();
  release();
  await other.getByRole("button", { name: "Browse opponents" }).click();
  expect((await save(page)).game).toEqual({
    id: "axiom",
    moves: [],
    observation: null,
  });
  expect(api.histories).toEqual([]);
});

for (const status of [307, 308])
  test(
    "rejects HTTP " + status + " without forwarding a turn",
    async ({ page, site }) => {
      await service(page);
      let forwarded = 0;
      await page.route("**/forwarded", async (route) => {
        forwarded++;
        await route.fulfill({ json: roster });
      });
      const redirect = {
        status,
        headers: { location: site + "forwarded" },
        body: "",
      };
      await page.route("**/api/agent/*/move", (route) =>
        route.fulfill(redirect),
      );
      await page.goto(site + "#agents");
      await page.getByRole("button", { name: "Play Pip", exact: true }).click();
      await whiteMove(page);
      await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
      expect((await save(page)).game.moves).toEqual(["e2e4"]);
      await page.route("**/api/agents", (route) => route.fulfill(redirect));
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(page.getByRole("article")).toHaveCount(12);
      await expect(page.getByRole("button")).toHaveCount(0);
      expect(forwarded).toBe(0);
    },
  );

test("healthy failure preserves the pending snapshot through explicit Retry", async ({
  page,
  site,
}) => {
  const api = await service(page);
  api.fail = true;
  let release!: () => void;
  api.hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto(site + "#agents");
  await page.getByRole("button", { name: "Play Pip", exact: true }).click();
  await whiteMove(page);
  await expect.poll(() => api.histories.length).toBe(1);
  const pending = await save(page);
  expect(pending.game.moves).toEqual(["e2e4"]);
  release();
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  expect(await save(page)).toEqual(pending);
  api.fail = false;
  await retry.click();
  await expect(page.getByRole("heading", { name: "Your turn" })).toBeVisible();
  const { moves } = (await save(page)).game;
  expect(moves).toHaveLength(2);
  const board = new Chess();
  moves.forEach((move: string) => board.move(move));
  expect(api.histories).toEqual([pending.game.moves, pending.game.moves]);
});

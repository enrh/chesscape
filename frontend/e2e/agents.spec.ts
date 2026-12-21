import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import source from "../../docs/design/agents.json" with { type: "json" };
const profiles = source.agents.map(({ id, name, intro, elo, about }) => ({
  id,
  name,
  intro,
  elo,
  about,
}));
const key = "chesscape:/:agents";
const saved = {
  version: 1,
  gameId: "seed",
  revision: 1,
  agentId: "pip",
  color: "w",
  lastObservation: null,
  moves: ["e2e4"],
};
const result = {
  event: "result",
  move: "e7e5",
  about: "A lively café in the center.",
};
const line = (data: unknown) => JSON.stringify(data) + "\n";
const tool = (status: string, tool = "legal_moves") =>
  line({ event: "tool", status, tool });
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function select(p: Page, name: string) {
  await p
    .getByRole("button", { name: new RegExp("^" + name + " Target Elo") })
    .click();
  await button(p, "Select " + name).click();
  await button(p, "Start with " + name).click();
}
async function setup(c: BrowserContext) {
  await c.route("**/api/agents", (r) => r.fulfill({ json: profiles }));
}
async function seed(p: Page, moves = saved.moves) {
  await p.goto("./#agents");
  await p.evaluate(
    ({ key, record }) => localStorage.setItem(key, JSON.stringify(record)),
    { key, record: { ...saved, moves } },
  );
  await p.reload();
}
const record = (p: Page) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);
const square = (p: Page, s: string) => p.locator('[data-square="' + s + '"]');
async function play(p: Page, from: string, to: string) {
  await square(p, from).click();
  await square(p, to).click();
}

test("start, play and replace each of the twelve opponents", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await setup(context);
  const posts: { url: string; body: unknown }[] = [];
  await page.route("**/api/agent/*/move", async (r) => {
    posts.push({ url: r.request().url(), body: r.request().postDataJSON() });
    expect((await record(page)).moves).toEqual(["e2e4"]);
    await r.fulfill({
      contentType: "application/x-ndjson",
      body: line(result),
    });
  });
  await page.goto("./#agents");
  for (const [i, profile] of profiles.entries()) {
    await select(page, profile.name);
    if (i) {
      await expect(
        page.getByText(
          "Replace your saved game against " + profiles[i - 1].name + "?",
        ),
      ).toBeVisible();
      await button(page, "Cancel").click();
      expect((await record(page)).agentId).toBe(profiles[i - 1].id);
      await button(page, "Start with " + profile.name).click();
      await button(page, "Replace game").click();
    }
    await expect(page.getByText("Your move", { exact: true })).toBeVisible();
    expect(posts.length).toBe(i);
    await play(page, "e2", "e4");
    await expect(page.getByText(result.about)).toBeVisible();
    expect(posts[i].body).toEqual({ moves: ["e2e4"] });
    expect(posts[i].url).toContain("/agent/" + profile.id + "/move");
    await button(page, "Opponent roster").click();
  }
});

type Harness = Window & {
  calls: number;
  feed: (s: string, split?: boolean) => void;
  finish: () => void;
  broken: () => void;
  failWrite: boolean;
  responseStatus: number;
  type: string;
  probes: number;
};
async function stream(p: Page) {
  await p.addInitScript(() => {
    const w = window as unknown as Harness,
      original = window.fetch,
      write = Storage.prototype.setItem;
    w.calls = 0;
    w.probes = 0;
    w.responseStatus = 200;
    w.type = "application/x-ndjson";
    Storage.prototype.setItem = function (k, v) {
      if (w.failWrite) throw Error();
      write.call(this, k, v);
    };
    window.fetch = (url, init) => {
      if (String(url) === "./api/agents") w.probes++;
      if (!String(url).includes("/move")) return original(url, init);
      w.calls++;
      const body = new ReadableStream({
        start(c) {
          w.feed = (s, split) => {
            const bytes = new TextEncoder().encode(s);
            if (split) for (const b of bytes) c.enqueue(new Uint8Array([b]));
            else c.enqueue(bytes);
          };
          w.finish = () => c.close();
          w.broken = () => c.error(Error("interrupted"));
        },
      });
      return Promise.resolve(
        new Response(body, {
          status: w.responseStatus,
          headers: { "Content-Type": w.type },
        }),
      );
    };
  });
}
async function feed(p: Page, data: string, split = false) {
  await p.evaluate(
    ([s, b]) => (window as unknown as Harness).feed(String(s), !!b),
    [data, split],
  );
}
const finish = (p: Page) =>
  p.evaluate(() => (window as unknown as Harness).finish());
async function retry(p: Page) {
  await button(p, "Retry turn").click();
}

test("progressive UTF-8 stream, independent switches and EOF commit", async ({
  page,
  context,
}) => {
  await setup(context);
  await stream(page);
  await seed(page);
  await button(page, "Resume Pip").click();
  await retry(page);
  await feed(page, tool("started") + tool("started", "stockfish"), true);
  await expect(page.getByText("Stockfish analysis in progress")).toBeVisible();
  await page.getByRole("switch", { name: /Tool activity/ }).click();
  await expect(page.getByText("Legal move lookup in progress")).toHaveCount(0);
  await feed(
    page,
    tool("complete", "stockfish") + tool("complete") + line(result),
    true,
  );
  expect((await record(page)).moves).toEqual(saved.moves);
  await expect(square(page, "e7")).toHaveAttribute(
    "aria-label",
    "e7, Black pawn",
  );
  const turnHeading = page.locator("aside h2[aria-live='polite']");
  await expect(turnHeading).toHaveText("Pip to move");
  await finish(page);
  await expect(turnHeading).toHaveText("Your move");
  await expect(page.getByText(result.about)).toBeVisible();
  await page.getByRole("switch", { name: /Commentary/ }).click();
  await page.getByRole("switch", { name: /Tool activity/ }).click();
  await expect(page.getByText(result.about)).toHaveCount(0);
  await expect(page.getByText("Stockfish analysis completed")).toBeVisible();
  expect((await record(page)).moves).toEqual(["e2e4", "e7e5"]);
});

for (const kind of [
  "bad status",
  "bad type",
  "schema",
  "duplicate move",
  "escaped duplicate",
  "notation",
  "incomplete tool",
  "unmatched complete",
  "double start",
  "missing terminal",
  "duplicate terminal",
  "trailing bytes",
  "truncated line",
  "illegal",
  "multiple moves",
  "broken after result",
  "broken during tool",
  "timeout",
  "failed write",
  "error",
])
  test(
    "preserves the saved player move on " + kind,
    async ({ page, context }) => {
      await setup(context);
      await stream(page);
      await seed(page);
      await button(page, "Resume Pip").click();
      if (kind === "timeout") await page.clock.install();
      const before = await record(page);
      await page.evaluate((k) => {
        const w = window as unknown as Harness;
        if (k === "bad status") w.responseStatus = 201;
        if (k === "bad type") w.type = "text/html";
        if (k === "failed write") w.failWrite = true;
      }, kind);
      await retry(page);
      const data: Record<string, string> = {
        "duplicate move":
          '{"event":"result","move":"e7e6","move":"e7e5","about":"Good move."}\n',
        "escaped duplicate":
          '{"event":"result","m\\u006fve":"e7e6","move":"e7e5","about":"Good move."}\n',
        schema: line({ ...result, private: "extra" }),
        notation: line({ ...result, about: "Try Nf3." }),
        "broken during tool": tool("started"),
        "incomplete tool": tool("started") + line(result),
        "unmatched complete": tool("complete") + line(result),
        "double start": tool("started") + tool("started"),
        "missing terminal": "",
        "duplicate terminal": line(result) + line(result),
        "trailing bytes": line(result) + "x",
        "truncated line": JSON.stringify(result),
        illegal: line({ ...result, move: "e7e2" }),
        "multiple moves": line({ ...result, move: "e7e5 d2d4" }),
        error:
          tool("started") +
          line({ event: "error", category: "do not display this" }),
      };
      if (kind === "timeout") {
        await feed(page, tool("started"));
        await expect(
          page.getByText("Legal move lookup in progress"),
        ).toBeVisible();
        await page.clock.fastForward(330001);
      } else if (!["bad status", "bad type"].includes(kind)) {
        await feed(page, data[kind] ?? line(result));
        if (kind === "broken after result" || kind === "broken during tool")
          await page.evaluate(() => (window as unknown as Harness).broken());
        else await finish(page);
      }
      await expect(button(page, "Retry turn")).toBeVisible();
      expect(await record(page)).toEqual(before);
      await expect(square(page, "e7")).toHaveAttribute(
        "aria-label",
        "e7, Black pawn",
      );
      expect(
        await page.evaluate(() => (window as unknown as Harness).calls),
      ).toBe(1);
      if (kind !== "failed write" && kind !== "error")
        expect(
          await page.evaluate(() => (window as unknown as Harness).probes),
        ).toBeGreaterThan(1);
      await expect(page.getByText("Legal move lookup in progress")).toHaveCount(
        0,
      );
      await expect(page.getByText("do not display this")).toHaveCount(0);
    },
  );

for (const status of [307, 308])
  test("move POST refuses " + status, async ({ page, context }) => {
    await setup(context);
    let posts = 0,
      targets = 0;
    await page.route("**/api/agent/pip/move", (r) => {
      posts++;
      return r.fulfill({ status, headers: { Location: "/redirect-target" } });
    });
    await page.route("**/redirect-target", (r) => {
      targets++;
      return r.fulfill({ body: "unexpected" });
    });
    await seed(page);
    await button(page, "Resume Pip").click();
    await retry(page);
    await expect(
      page.getByText("Reply interrupted. Your move is saved."),
    ).toBeVisible();
    expect([posts, targets]).toEqual([1, 0]);
    expect((await record(page)).moves).toEqual(saved.moves);
  });

test("two-tab Resume race holds the slot through Retry until owner closes", async ({
  page,
  context,
}) => {
  await setup(context);
  await stream(page);
  await seed(page);
  const other = await context.newPage();
  await stream(other);
  await other.goto("./#agents");
  await Promise.all([
    button(page, "Resume Pip").click(),
    button(other, "Resume Pip").click(),
  ]);
  const pages = [page, other];
  await expect
    .poll(async () =>
      (
        await Promise.all(pages.map((p) => button(p, "Retry turn").count()))
      ).reduce((a, b) => a + b, 0),
    )
    .toBe(1);
  const owner = (await button(page, "Retry turn").count()) ? page : other;
  const loser = owner === page ? other : page;
  await retry(owner);
  await button(loser, "Clear saved activity").click();
  await expect(
    loser.getByText("This game is open in another tab."),
  ).toBeVisible();
  await select(loser, "Axiom");
  await button(loser, "Replace game").click();
  expect(await record(loser)).toEqual(saved);
  expect(await owner.evaluate(() => (window as unknown as Harness).calls)).toBe(
    1,
  );
  await owner.close();
  await button(loser, "Resume Pip").click();
  await expect(button(loser, "Retry turn")).toBeVisible();
  expect(await record(loser)).toEqual(saved);
  expect(await loser.evaluate(() => (window as unknown as Harness).calls)).toBe(
    0,
  );
  await retry(loser);
  await feed(loser, line(result));
  await finish(loser);
  await expect(loser.getByText(result.about)).toBeVisible();
  expect((await record(loser)).moves).toEqual(["e2e4", "e7e5"]);
});

for (const action of ["outage", "navigate", "clear", "pagehide"])
  test(
    "late stream after " + action + " cannot publish",
    async ({ page, context }) => {
      await setup(context);
      await stream(page);
      await seed(page);
      await button(page, "Resume Pip").click();
      await retry(page);
      await feed(page, line(result));
      if (action === "navigate")
        await page.getByRole("link", { name: "Vision" }).click();
      if (action === "outage")
        await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      if (action === "clear")
        await button(page, "Clear saved activity").click();
      if (action === "pagehide")
        await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
      if (action === "outage") {
        await expect(page.getByText("API unavailable")).toBeVisible();
        await expect(page.locator(".agent-roster button:visible")).toHaveCount(
          12,
        );
        await expect(page.locator(".board")).toHaveCount(0);
        await page.evaluate(() => window.dispatchEvent(new Event("online")));
      }
      if (action === "navigate")
        await page.getByRole("link", { name: "Agents" }).click();
      if (action === "clear") {
        await select(page, "Axiom");
        await expect(
          page.getByText("Your move", { exact: true }),
        ).toBeVisible();
        await finish(page);
        expect((await record(page)).moves).toEqual([]);
        expect((await record(page)).agentId).toBe("axiom");
      } else {
        await button(page, "Resume Pip").click();
        await finish(page);
        await expect(button(page, "Retry turn")).toBeVisible();
        expect(await record(page)).toEqual(saved);
        await retry(page);
        await feed(page, line(result));
        await finish(page);
        await expect(page.getByText(result.about)).toBeVisible();
        expect(
          await page.evaluate(() => (window as unknown as Harness).calls),
        ).toBe(2);
      }
    },
  );

test("unavailable lock denies writes and requests", async ({
  page,
  context,
}) => {
  await setup(context);
  await stream(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await seed(page);
  await button(page, "Resume Pip").click();
  await expect(page.getByText(/Browser locking is unavailable/)).toBeVisible();
  await button(page, "Clear saved activity").click();
  expect(await record(page)).toEqual(saved);
  expect(await page.evaluate(() => (window as unknown as Harness).calls)).toBe(
    0,
  );
});

test("fresh lock read rejects stale empty slot and replacement confirmation", async ({
  page,
  context,
}) => {
  await setup(context);
  await page.goto("./#agents");
  await expect(
    page.getByRole("heading", { name: "Choose an opponent" }),
  ).toBeVisible();
  await page.evaluate(
    ({ key, saved }) => localStorage.setItem(key, JSON.stringify(saved)),
    { key, saved },
  );
  await select(page, "Axiom");
  await expect(
    page.getByText("Saved activity changed. Choose again."),
  ).toBeVisible();
  expect(await record(page)).toEqual(saved);
  await button(page, "Start with Axiom").click();
  const updated = { ...saved, revision: 2, moves: ["e2e4", "e7e5"] };
  await page.evaluate(
    ({ key, updated }) => localStorage.setItem(key, JSON.stringify(updated)),
    { key, updated },
  );
  await button(page, "Replace game").click();
  await expect(button(page, "Replace game")).toHaveCount(0);
  expect(await record(page)).toEqual(updated);
});

test("failed player save blocks POST, terminal player move ends input", async ({
  page,
  context,
}) => {
  await setup(context);
  await stream(page);
  await seed(page, ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6"]);
  await button(page, "Resume Pip").click();
  await page.evaluate(() => ((window as unknown as Harness).failWrite = true));
  await play(page, "h5", "f7");
  await expect(page.getByText(/Could not save/)).toBeVisible();
  expect((await record(page)).moves.length).toBe(6);
  await expect(square(page, "h5")).toHaveAttribute(
    "aria-label",
    "h5, White queen",
  );
  await page.evaluate(() => ((window as unknown as Harness).failWrite = false));
  await play(page, "h5", "f7");
  await expect(page.getByRole("heading", { name: "White wins by checkmate" }))
    .toHaveAttribute("aria-live", "polite");
  await expect(square(page, "f7")).toHaveAttribute("aria-disabled", "true");
  expect(await page.evaluate(() => (window as unknown as Harness).calls)).toBe(
    0,
  );
});

test("healthy roster probe preserves a pending request; stale storage prevents commit", async ({
  page,
  context,
}) => {
  await setup(context);
  await stream(page);
  await seed(page);
  await button(page, "Resume Pip").click();
  await retry(page);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Pip is thinking…")).toBeVisible();
  await feed(page, line(result));
  const updated = { ...saved, gameId: "changed" };
  await page.evaluate(
    ({ key, updated }) => localStorage.setItem(key, JSON.stringify(updated)),
    { key, updated },
  );
  await finish(page);
  await expect(button(page, "Resume Pip")).toBeVisible();
  expect(await record(page)).toEqual(updated);
  expect(await page.evaluate(() => (window as unknown as Harness).calls)).toBe(
    1,
  );
});

test("phone board shows Book for an explicit reply and restores flip on reload", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 840 });
  await setup(context);
  await stream(page);
  await seed(page);
  await button(page, "Resume Pip").click();
  await retry(page);
  await feed(page, line(result));
  await finish(page);
  await expect(
    square(page, "e5").getByRole("img", { name: "Book" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Move history" }).getByText("Book"),
  ).toBeVisible();
  await button(page, "Flip board").click();
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.reload();
  await button(page, "Resume Pip").click();
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  expect(await page.evaluate(() => (window as unknown as Harness).calls)).toBe(
    0,
  );
});

test("selecting another opponent cancels replacement confirmation", async ({
  page,
  context,
}) => {
  await setup(context);
  await seed(page);
  await select(page, "Axiom");
  await expect(button(page, "Replace game")).toBeVisible();
  await page.getByRole("button", { name: /^Rivet Target Elo/ }).click();
  await button(page, "Select Rivet").click();
  await expect(button(page, "Replace game")).toHaveCount(0);
  await button(page, "Start with Rivet").click();
  await button(page, "Replace game").click();
  await expect(page.getByText("Your move", { exact: true })).toBeVisible();
  expect((await record(page)).agentId).toBe("rivet");
});

test("view changes preserve pending and completed analysis at the end of a long history", async ({
  page,
  context,
}) => {
  await setup(context);
  await page.addInitScript(() => {
    let workers = 0;
    class WorkerFixture {
      onmessage?: (e: { data: string }) => void;
      terminate() {}
      postMessage(command: string) {
        const emit = (data: string) =>
          queueMicrotask(() => this.onmessage?.({ data }));
        if (command === "uci") {
          document.body.dataset.workers = String(++workers);
          window.addEventListener("finish-review", () => emit("uciok"), {
            once: true,
          });
        }
        if (command === "isready") emit("readyok");
        if (command.startsWith("go ")) {
          emit("info depth 10 score cp 0");
          emit("bestmove h6h5");
        }
      }
    }
    Object.defineProperty(window, "Worker", { value: WorkerFixture });
  });
  const moves = ["23:76", "34:65"].flatMap((step) =>
    Array.from("abcdefgh").flatMap((file) =>
      step.split(":").map((ranks) => file + ranks[0] + file + ranks[1]),
    ),
  );
  await seed(page, moves);
  await button(page, "Resume Pip").click();
  await expect(page.locator("body")).toHaveAttribute("data-workers", "1");
  await button(page, "Flip board").click();
  await page.getByRole("switch", { name: /Commentary/ }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-review")));
  const grade = page.locator(".history").getByText("Excellent");
  await expect(grade).toBeInViewport();
  await page.getByRole("switch", { name: /Coordinates/ }).click();
  await expect(grade).toBeInViewport();
  await expect(page.locator("body")).toHaveAttribute("data-workers", "1");
  expect(
    await page.locator(".history").evaluate((el) => el.scrollTop),
  ).toBeGreaterThan(0);
});

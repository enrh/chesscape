import { test, expect, type Page } from "@playwright/test";
import profiles from "../../docs/design/agents.json" with { type: "json" };
import fixtures from "../../fixtures/streams.json" with { type: "json" };
const control = (p: Page, action: string) =>
  p.locator('[data-action="' + action + '"]');
const game = (p: Page) =>
  p.evaluate(
    () => JSON.parse(localStorage.getItem("chesscape:/:agents")!).value.game,
  );
async function start(p: Page) {
  await p.route("**/ready", (r) => r.fulfill({ status: 204 }));
  await p.goto("/#agents");
  await control(p, "start").click();
}
async function e4(p: Page) {
  for (const square of ["e2", "e4"])
    await p.locator('[data-square="' + square + '"]').click();
}
test("start each opponent and confirm replacement or reset", async ({
  page,
}) => {
  await page.route("**/ready", (r) => r.fulfill({ status: 204 }));
  await page.goto("/#agents");
  await expect(control(page, "start")).toHaveCSS("background-color", "rgb(102, 255, 204)");
  for (const agent of profiles) {
    await page.locator('[data-id="' + agent.id + '"]').click();
    await control(page, "start").click();
    if (agent !== profiles[0]) await control(page, "replace").click();
    await expect(
      page.getByRole("heading", { name: "Your move" }),
    ).toBeVisible();
    await expect(page.locator(".turn img")).toHaveAttribute(
      "src",
      agent.artwork.portrait,
    );
    expect(await game(page)).toMatchObject({
      opponent: agent.id,
      color: "white",
      moves: [],
      evaluation: false,
    });
    await control(page, "roster").click();
  }
  await page.locator('[data-id="pip"]').click();
  await control(page, "start").click();
  await control(page, "cancel").click();
  await expect(control(page, "resume")).toContainText(profiles.at(-1)!.name);
  await expect(control(page, "resume")).toHaveCSS("background-color", "rgb(102, 255, 204)");
  await expect(control(page, "start")).toHaveCSS("background-color", "rgb(39, 39, 39)");
  await control(page, "resume").click();
  await page.route("**/agent/*/move", (r) => r.fulfill({ status: 400 }));
  await e4(page);
  await control(page, "retry").waitFor();
  await control(page, "reset").click();
  await control(page, "cancel").click();
  expect((await game(page)).moves).toEqual(["e2e4"]);
  await control(page, "reset").click();
  await control(page, "replace").click();
  expect((await game(page)).moves).toEqual([]);
});
test("interruption retains history and only explicit retry sends", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/agent/*/move", async (r) => {
    calls++;
    expect(r.request().postDataJSON()).toEqual({ moves: ["e2e4"] });
    expect((await game(page)).moves).toEqual(["e2e4"]);
    await r.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: calls === 1 ? fixtures[2].body : fixtures[1].body,
    });
  });
  await start(page);
  await control(page, "commentary").click();
  await e4(page);
  await expect(control(page, "resume")).toContainText("Pip");
  await page.reload();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await control(page, "resume").click();
  await expect(control(page, "commentary")).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(control(page, "activity")).toHaveAttribute(
    "aria-checked",
    "true",
  );
  const interrupted = page.getByRole("heading", { name: "Turn interrupted" });
  await expect(interrupted).toHaveCSS("color", "rgb(255, 102, 102)");
  await expect(interrupted.locator('svg[aria-hidden="true"]')).toBeVisible();
  await expect(control(page, "retry")).toHaveCSS("background-color", "rgb(102, 255, 204)");
  await expect(control(page, "retry")).toHaveCSS("height", "44px");
  expect(calls).toBe(1);
  await control(page, "retry").click();
  await expect(page.getByText("Checked legal moves")).toBeVisible();
  await control(page, "activity").click();
  await control(page, "commentary").click();
  await expect(page.locator("blockquote")).toHaveText("An energetic start.");
  expect(await game(page)).toMatchObject({
    moves: ["e2e4", "e7e5"],
    commentary: true,
    activity: false,
  });
  expect(calls).toBe(2);
});
for (const status of [502, 503, 504])
  test(
    "gateway " + status + " preserves game until explicit retry",
    async ({ page }) => {
      let calls = 0;
      await page.route("**/agent/*/move", (r) => {
        calls++;
        return r.fulfill({ status });
      });
      await start(page);
      await e4(page);
      await expect(page.locator(".availability")).toContainText("unavailable");
      await expect(page.getByRole("button")).toHaveCount(12);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await control(page, "resume").click();
      await expect(control(page, "retry")).toBeVisible();
      expect((await game(page)).moves).toEqual(["e2e4"]);
      expect(calls).toBe(1);
    },
  );

async function delayReply(page: Page) {
  await page.addInitScript((result) => {
    const original = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).includes("/move")) return original(url, options);
      options?.signal?.addEventListener("abort", () => {
        document.body.dataset.turnAborted = "true";
      });
      return Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(result));
              window.addEventListener("test-eof", () => controller.close(), {
                once: true,
              });
            },
          }),
          { headers: { "Content-Type": "application/x-ndjson" } },
        ),
      );
    };
  }, fixtures[0].body);
}

for (const leave of ["roster", "reset", "clear", "offline", "navigate"]) {
  test("late reply after " + leave + " cannot commit", async ({ page }) => {
    await delayReply(page);
    await start(page);
    await e4(page);
    await expect(page.getByText("Pip is thinking")).toBeVisible();
    const thinking = page.getByRole("heading", { name: "Pip is thinking" });
    await expect(thinking).toHaveCSS("color", "rgb(183, 183, 183)");
    await expect(thinking.locator('svg[aria-hidden="true"]')).toBeVisible();
    await page.locator('[data-square="e7"]').click();
    await page.locator('[data-square="e5"]').click();
    expect((await game(page)).moves).toEqual(["e2e4"]);
    if (leave === "offline")
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    else if (leave === "navigate")
      await page.locator('nav a[href="#open"]').click();
    else await control(page, leave).click();
    if (leave === "reset") await control(page, "replace").click();
    await page.evaluate(() => window.dispatchEvent(new Event("test-eof")));
    if (leave === "clear") {
      expect(
        await page.evaluate(() => localStorage.getItem("chesscape:/:agents")),
      ).toBe(null);
    } else
      expect((await game(page)).moves).toEqual(
        leave === "reset" ? [] : ["e2e4"],
      );
  });
}

test("terminal player move skips request and renders outcome", async ({
  page,
}) => {
  const replies = ["e7e5", "b8c6", "g8f6"];
  let calls = 0;
  await page.route("**/agent/*/move", (r) =>
    r.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({
          event: "result",
          move: replies[calls++],
          about: "A lively opening.",
        }) + "\n",
    }),
  );
  await start(page);
  for (const move of ["e2e4", "f1c4", "d1h5", "h5f7"]) {
    await expect(page.getByText("Your move", { exact: true })).toBeVisible();
    for (const square of [move.slice(0, 2), move.slice(2)])
      await page.locator('[data-square="' + square + '"]').click();
  }
  const outcome = page.getByRole("heading", { name: "White wins by checkmate" });
  await expect(outcome).toHaveCSS("color", "rgb(102, 255, 204)");
  await expect(outcome.locator('svg[aria-hidden="true"]')).toBeVisible();
  expect(calls).toBe(3);
});
test("display preferences persist and evaluation uses classifier", async ({
  page,
}) => {
  await page.route("**/engine/*.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `onmessage = ({data}) => {
      if (data === "uci") postMessage("uciok");
      if (data === "isready") postMessage("readyok");
      if (data.startsWith("go")) {
        postMessage("info depth 10 score cp 0");
        postMessage("bestmove a2a3");
      }
    };`,
    }),
  );
  await page.route("**/agent/*/move", (r) => r.fulfill({ status: 400 }));
  await start(page);
  await control(page, "coordinates").click();
  await control(page, "flip").click();
  await control(page, "evaluation").click();
  for (const square of ["a2", "a3"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(
    page.locator('[data-square="a3"] [data-quality]'),
  ).toHaveAttribute("aria-label", "Excellent");
  await page.reload();
  await control(page, "resume").click();
  expect(await game(page)).toMatchObject({
    coordinates: false,
    orientation: "black",
    evaluation: true,
  });
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await expect(page.locator(".sq .file")).toHaveCount(0);
});

test("invalid replies leave the player's board and persisted history intact", async ({
  page,
}) => {
  const result = fixtures[0].body;
  const bodies = [
    fixtures[3].body,
    fixtures[4].body,
    fixtures[5].body,
    result.replace("A lively début!", "🟢"),
    '{"event":"tool","status":"started","tool":"stockfish"}\n' + result,
    '{"event":"tool","status":"started","tool":"stockfish"}\n{"event":"error","category":"provider"}\n',
    result + result,
    '{"event":"error","category":"provider"}\n',
    result.replace("A lively début!", "<b>Nice opening!</b>"),
  ];
  let calls = 0;
  await page.route("**/agent/*/move", (r) =>
    r.fulfill({ contentType: "application/x-ndjson", body: bodies[calls++] }),
  );
  await start(page);
  await e4(page);
  for (let i = 1; i < bodies.length; i++) {
    await expect(control(page, "retry")).toBeVisible();
    await expect(
      page.getByText("Your move to e4 is saved.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByText("Evaluating with Stockfish")).toHaveCount(0);
    expect(await game(page)).toMatchObject({
      moves: ["e2e4"],
      observation: "",
    });
    await expect(page.locator('[data-square="e7"]')).toHaveAttribute(
      "aria-label",
      "e7 black pawn",
    );
    await expect(page.locator('[data-square="e4"]')).toHaveAttribute(
      "aria-label",
      "e4 white pawn",
    );
    await control(page, "retry").evaluate((button) => {
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    });
  }
  await expect(page.locator("blockquote")).toHaveText("<b>Nice opening!</b>");
  await expect(page.locator("blockquote b")).toHaveCount(0);
  expect((await game(page)).moves).toEqual(["e2e4", "e7e5"]);
  expect(calls).toBe(bodies.length);
});

test("a turn that exceeds the browser deadline aborts and rechecks readiness", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const nativeTimeout = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) =>
      nativeTimeout(callback, delay === 320000 ? 60 : delay, ...args);
    const original = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).includes("/move")) return original(url, options);
      return new Promise((_resolve, reject) =>
        options!.signal!.addEventListener(
          "abort",
          () => {
            document.body.dataset.turnAborted = "true";
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true },
        ),
      );
    };
  });
  await start(page);
  await e4(page);
  await expect(page.locator("body")).toHaveAttribute(
    "data-turn-aborted",
    "true",
  );
  await control(page, "resume").click();
  await expect(control(page, "retry")).toBeVisible();
  expect((await game(page)).moves).toEqual(["e2e4"]);
});

test("reset preserves preferences and restore screens saved observations", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/:agents",
      JSON.stringify({
        version: 1,
        value: {
          game: {
            opponent: "pip",
            moves: ["e2e4", "e7e5"],
            color: "white",
            observation:
              "My best move is to capture your pawn. White is ahead by 42 cp.",
            commentary: true,
            activity: false,
            coordinates: false,
            evaluation: true,
            orientation: "black",
          },
        },
      }),
    );
  });
  await page.route("**/ready", (r) => r.fulfill({ status: 204 }));
  await page.goto("/#agents");
  await control(page, "resume").click();
  await expect(page.locator("blockquote")).toHaveText(profiles[0].intro);
  await control(page, "commentary").click();
  await control(page, "reset").click();
  await control(page, "replace").click();
  expect(await game(page)).toMatchObject({
    moves: [],
    observation: "",
    commentary: false,
    activity: false,
    coordinates: false,
    evaluation: true,
    orientation: "black",
  });
});

for (const change of ["replace", "clear", "stale action", "stale EOF"]) {
  test("another tab's " + change + " supersedes a pending reply", async ({ page, context }) => {
    await delayReply(page);
    if (change.startsWith("stale")) {
      // Exercise the interval before the browser delivers the storage event.
      await page.addInitScript(() => {
        window.addEventListener("storage", event => event.stopImmediatePropagation());
      });
    }
    await start(page);
    await e4(page);
    await expect(page.getByText("Pip is thinking")).toBeVisible();
    const other = await context.newPage();
    await other.route("**/ready", r => r.fulfill({status: 204}));
    await other.goto("/#agents");
    if (change === "clear") {
      await control(other, "resume").click();
      await control(other, "clear").click();
    } else {
      await other.locator('[data-id="axiom"]').click();
      await control(other, "start").click();
      await control(other, "replace").click();
    }
    if (change === "stale action") await control(page, "flip").click();
    if (change !== "stale EOF")
      await expect(page.locator("body")).toHaveAttribute("data-turn-aborted", "true");
    await page.evaluate(() => window.dispatchEvent(new Event("test-eof")));
    await expect(control(page, "start")).toBeVisible();
    if (change === "clear") {
      await expect(control(page, "resume")).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("chesscape:/:agents"))).toBeNull();
    } else {
      await expect(control(page, "resume")).toContainText("Axiom");
      expect(await game(other)).toMatchObject({opponent: "axiom", moves: [], orientation: "white"});
    }
  });
}

test("cancel promotion returns focus to the board and preserves history", async ({ page, hasTouch }) => {
  const moves = ["a2a4", "h7h5", "a4a5", "h5h4", "a5a6", "h4h3", "a6b7", "h3g2"];
  await page.addInitScript(moves => {
    localStorage.setItem("chesscape:/:agents", JSON.stringify({
      version: 1,
      value: { game: { opponent: "pip", moves } },
    }));
  }, moves);
  await page.route("**/ready", r => r.fulfill({ status: 204 }));
  let calls = 0;
  await page.route("**/agent/*/move", r => { calls++; return r.abort(); });
  await page.goto("/#agents");
  await control(page, "resume").click();
  if (hasTouch) await page.setViewportSize({ width: 320, height: 844 });
  for (const square of ["b7", "a8"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.locator("[data-promotion]").first()).toBeFocused();
  const cancel = control(page, "cancel-promotion");
  const panel = (await page.locator(".panel").boundingBox())!;
  for (const button of await page.locator('[data-promotion], [data-action="cancel-promotion"]').all()) {
    const bounds = (await button.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(panel.x + panel.width);
  }
  if (hasTouch) await cancel.tap();
  else await cancel.click();
  await expect(page.getByText("Promote pawn")).toHaveCount(0);
  await expect(page.locator('.sq[tabindex="0"]')).toBeFocused();
  await expect(page.locator('[data-square="b7"]')).toHaveAttribute("aria-label", "b7 white pawn");
  expect((await game(page)).moves).toEqual(moves);
  expect(calls).toBe(0);
});

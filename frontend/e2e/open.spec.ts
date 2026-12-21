import { test, expect } from "@playwright/test";
test("tap, flip, keyboard, drag and restore a saved standard game", async ({
  page,
}) => {
  await page.goto("./");
  const square = (s: string) => page.locator('[data-square="' + s + '"]');
  await square("e2").click();
  await expect(square("e4").locator(".legal")).toBeVisible();
  await square("e4").click();
  await expect(square("e2")).toHaveClass(/origin/);
  await page.getByRole("button", { name: "Flip board" }).click();
  await square("e7").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(square("e5")).toBeFocused();
  await page.keyboard.press("Enter");
  await square("g1").dragTo(square("f3"));
  await expect(page.getByRole("table")).toContainText("Nf3");
  await page.getByRole("switch", { name: "Validate moves" }).click();
  await square("a1").click();
  await square("a4").click();
  await square("b7").click();
  await square("a1").click();
  await page.reload();
  await expect(square("a1")).toHaveAccessibleName(/Black pawn/);
  await expect(
    page.getByRole("switch", { name: "Move evaluation" }),
  ).toBeDisabled();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("switch", { name: "Validate moves" }).click();
  await expect(square("a4")).toHaveAccessibleName(/rook/);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("switch", { name: "Validate moves" }).click();
  await expect(square("a1")).toHaveAccessibleName(/White rook/);
  await expect(
    page.getByRole("heading", { name: "Black to move" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Vision" }).click();
  await page.getByRole("link", { name: "Open Board" }).click();
  await expect(square("f3")).toHaveAccessibleName(/knight/);
});
for (const width of [1280, 800, 320])
  test("layout at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const board = (await page.locator(".board").boundingBox())!,
      panel = (await page.locator("aside").boundingBox())!;
    expect(
      width > 800
        ? panel.x >= board.x + board.width
        : panel.y >= board.y + board.height,
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(
      await page
        .locator(".board img")
        .evaluateAll((imgs) =>
          imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0),
        ),
    ).toBe(true);
  });
test("cancel promotion before choosing any of four pieces", async ({
  page,
}) => {
  await page.goto("./");
  const sq = (s: string) => page.locator('[data-square="' + s + '"]');
  for (const move of [
    "a2a4",
    "h7h5",
    "a4a5",
    "h5h4",
    "a5a6",
    "h4h3",
    "a6b7",
    "h3g2",
  ]) {
    await sq(move.slice(0, 2)).click();
    await sq(move.slice(2)).click();
  }
  for (const type of ["queen", "rook", "bishop", "knight"]) {
    await sq("b7").click();
    await sq("a8").click();
    await expect(
      page.getByRole("button", { name: type, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(sq("b7")).toHaveAccessibleName(/White pawn/);
    await page.reload();
  }
  await sq("b7").click();
  await sq("a8").click();
  await page.getByRole("button", { name: "knight", exact: true }).click();
  await expect(sq("a8")).toHaveAccessibleName(/White knight/);
});
test("isolates corrupt activity and honors reset and clear preferences", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => {
    localStorage.setItem(
      "chesscape:" + new URL(".", document.baseURI).pathname + ":open",
      "{",
    );
    localStorage.setItem(
      "chesscape:" + new URL(".", document.baseURI).pathname + ":vision",
      "other",
    );
  });
  await page.reload();
  await expect(
    page.getByText(/Saved activity could not be read/),
  ).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear saved activity" }).click();
  await page.getByRole("switch", { name: "Coordinates" }).click();
  await page.getByRole("button", { name: "Reset board" }).click();
  await expect(
    page.getByRole("switch", { name: "Coordinates" }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Clear saved activity" }).click();
  await expect(page.getByRole("switch", { name: "Coordinates" })).toBeChecked();
  expect(
    await page.evaluate(() => [
      localStorage.getItem(
        "chesscape:" + new URL(".", document.baseURI).pathname + ":open",
      ),
      localStorage.getItem(
        "chesscape:" + new URL(".", document.baseURI).pathname + ":vision",
      ),
    ]),
  ).toEqual([null, "other"]);
});
test("storage failure permits temporary play", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error("quota");
    };
  });
  await page.goto("./");
  await page.locator("[data-square=e2]").click();
  await page.locator("[data-square=e4]").click();
  await expect(page.getByText(/activity is temporary/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Black to move" }),
  ).toBeVisible();
});
for (const reduced of [true, false])
  test("castling slides and reduced motion " + reduced, async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.goto("./");
    await page.evaluate(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        this.setAttribute("data-animated", "true");
        return animate.apply(this, args);
      };
    });
    const sq = (s: string) => page.locator('[data-square="' + s + '"]');
    for (const move of [
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
      "f1c4",
      "g8f6",
      "e1g1",
    ]) {
      await sq(move.slice(0, 2)).click();
      await sq(move.slice(2)).click();
    }
    for (const to of ["g1", "f1"])
      expect(await sq(to).locator("img").getAttribute("data-animated")).toBe(
        reduced ? null : "true",
      );
  });
test("flip preserves selection and secondary drag cannot commit", async ({
  page,
}) => {
  await page.goto("./");
  const sq = (s: string) => page.locator('[data-square="' + s + '"]');
  await sq("e2").click();
  await page.getByRole("button", { name: "Flip board" }).click();
  await expect(sq("e2").locator(".selected")).toBeVisible();
  const from = (await sq("e2").boundingBox())!,
    to = (await sq("e4").boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(to.x + 10, to.y + 10);
  await page.mouse.up({ button: "right" });
  await expect(sq("e2")).toHaveAccessibleName(/White pawn/);
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await expect(sq("e2").locator(".selected")).toBeVisible();
});
test("sliding pawn remains visible above intervening squares", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      animation.currentTime = 0;
      return animation;
    };
  });
  await page.locator("[data-square=e2]").click();
  await page.locator("[data-square=e4]").click();
  expect(
    await page.evaluate(() => {
      const img = document.querySelector<HTMLElement>("[data-square=e4] img")!;
      img.style.pointerEvents = "auto";
      const r = img.getBoundingClientRect();
      return (
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === img
      );
    }),
  ).toBe(true);
});

test("free reload restores castling and en passant rights", async ({
  page,
}) => {
  await page.goto("./");
  const square = (s: string) => page.locator('[data-square="' + s + '"]');
  const move = async (uci: string) => {
    await square(uci.slice(0, 2)).click();
    await square(uci.slice(2)).click();
  };
  for (const uci of [
    "e2e4",
    "a7a6",
    "g1f3",
    "a6a5",
    "f1c4",
    "b7b6",
    "e4e5",
    "d7d5",
  ])
    await move(uci);
  const rules = page.getByRole("switch", { name: "Validate moves" });
  await rules.click();
  await square("a1").dragTo(square("b1"));
  await expect(page.getByText("Choose an empty square.")).toBeVisible();
  await expect(square("a1")).toHaveAccessibleName(/White rook/);
  await expect(square("b1")).toHaveAccessibleName(/White knight/);
  await move("h8d6");
  await page.reload();
  page.once("dialog", (d) => d.accept());
  await rules.click();
  await move("e5d6");
  await expect(square("d5")).toHaveAccessibleName(/empty/);
  await move("c7d6");
  await move("e1g1");
  await expect(square("f1")).toHaveAccessibleName(/White rook/);
  await expect(page.getByRole("table")).toContainText("O-O");
});

test("repetition survives free edits and locks the restored game", async ({
  page,
}) => {
  await page.goto("./");
  const square = (s: string) => page.locator('[data-square="' + s + '"]');
  const move = async (uci: string) => {
    await square(uci.slice(0, 2)).click();
    await square(uci.slice(2)).click();
  };
  const cycle = ["g1f3", "g8f6", "f3g1", "f6g8"];
  for (const uci of cycle) await move(uci);
  const rules = page.getByRole("switch", { name: "Validate moves" });
  await rules.click();
  await move("e8d5");
  await page.reload();
  page.once("dialog", (d) => d.accept());
  await rules.click();
  for (const uci of cycle) await move(uci);
  await expect(
    page.getByRole("heading", { name: "Draw by repetition" }),
  ).toBeVisible();
  await expect(square("e2")).toBeDisabled();
  const history = await page.getByRole("table").textContent();
  await square("e2").click({ force: true });
  await square("e4").click({ force: true });
  expect(await page.getByRole("table").textContent()).toBe(history);
});

test("a checking move announces check in the panel", async ({ page }) => {
  await page.goto("./");
  for (const uci of ["e2e4", "d7d6", "f1b5"]) {
    await page.locator('[data-square="' + uci.slice(0, 2) + '"]').click();
    await page.locator('[data-square="' + uci.slice(2) + '"]').click();
  }
  await expect(
    page
      .locator('aside [aria-live="polite"]')
      .getByText("Check", { exact: true }),
  ).toBeVisible();
});

test("two installation paths keep independent revisions across reload", async ({
  page,
}) => {
  // Serve the same production files under a second installation path.
  const prefix = "/second-board/";
  const home = new URL(
    "./",
    page.url().startsWith("http") ? page.url() : "http://localhost/",
  );
  await page.goto("./");
  home.href = new URL(".", page.url()).href;
  await page.route("**/second-board/**", async (route) => {
    const path = new URL(route.request().url()).pathname.slice(prefix.length);
    const response = await route.fetch({
      url: new URL(path || "index.html", home).href,
    });
    await route.fulfill({ response });
  });
  const flip = page.getByRole("button", { name: "Flip board" });
  await flip.click();
  await flip.click();
  await page.goto(prefix);
  await flip.click();
  await page.reload();
  const revisions = await page.evaluate(
    (paths) =>
      paths.map(
        (p) =>
          JSON.parse(localStorage.getItem("chesscape:" + p + ":open")!)
            .revision,
      ),
    [home.pathname, prefix],
  );
  expect(revisions).toEqual([2, 1]);
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await page.goto(home.href);
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
});

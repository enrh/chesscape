import { test, expect } from "./site";
test("standard game, options, navigation and reset", async ({
  page,
  site,
}, info) => {
  await page.goto(site);
  const square = (s: string) => page.locator('[data-square="' + s + '"]');
  const mobile = info.project.name === "mobile";
  const activate = async (s: string) =>
    mobile ? square(s).tap() : square(s).click();
  const board = await page
    .getByRole("group", { name: /Chessboard/ })
    .boundingBox();
  const panel = await page.locator("aside").boundingBox();
  expect(
    mobile
      ? panel!.y >= board!.y + board!.height
      : panel!.x >= board!.x + board!.width,
  ).toBeTruthy();
  await expect(page.locator("img.pc")).toHaveCount(32);
  expect(
    await page
      .locator("img")
      .evaluateAll((images) =>
        images.every((image) => image.complete && image.naturalWidth > 0),
      ),
  ).toBeTruthy();
  await square("d2").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square("e2")).toBeFocused();
  await page.keyboard.press("Enter");
  await activate("e4");
  await expect(
    page.getByRole("heading", { name: "Black to move" }),
  ).toBeVisible();
  if (mobile)
    expect(
      await page
        .locator(".pc")
        .evaluateAll((p) =>
          p.every((e) => getComputedStyle(e).animationName === "none"),
        ),
    ).toBeTruthy();
  await activate("b8");
  await expect(square("c6")).toHaveClass(/dest/);
  await page.getByRole("switch", { name: "Board coordinates" }).click();
  await page.getByRole("button", { name: "Flip board" }).click();
  await page.getByRole("link", { name: "Vision" }).click();
  await page.goto(site);
  await expect(
    page.getByRole("heading", { name: "Vision", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open Board" }).click();
  await page.reload();
  await expect(square("e4")).toHaveAccessibleName("e4, white pawn");
  await expect(page.locator(".board")).toHaveAccessibleName(/Black at bottom/);
  await expect(page.locator(".board .coord")).toHaveCount(0);
  await expect(page.locator(".sq.selected")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset board" }).click();
  await expect(
    page.getByRole("heading", { name: "White to move" }),
  ).toBeVisible();
  await expect(page.locator(".coord")).toHaveCount(16);
});

test("castling slides the king and rook and restores their squares", async ({
  page,
  site,
}, info) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/chesscape/:open",
      JSON.stringify({
        version: 1,
        value: {
          moves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1e2", "g8f6"],
          coordinates: true,
          evaluation: true,
          flipped: false,
        },
      }),
    );
  });
  await page.goto(site);
  await page.evaluate(() => {
    document.addEventListener("animationstart", (event) => {
      const sq = (event.target as Element).closest("[data-square]");
      if (sq) sq.setAttribute("data-animated", "true");
    });
  });
  await page.locator("[data-square=e1]").click();
  await page.locator("[data-square=g1]").click();
  await expect(page.locator("[data-square=f1]")).toHaveAccessibleName(
    "f1, white rook",
  );
  if (info.project.name === "desktop") {
    await expect(page.locator("[data-square=g1]")).toHaveAttribute(
      "data-animated",
      "true",
    );
    await expect(page.locator("[data-square=f1]")).toHaveAttribute(
      "data-animated",
      "true",
    );
  }
});

test("promotion waits for the selected piece", async ({ page, site }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/chesscape/:open",
      JSON.stringify({
        version: 1,
        value: {
          moves: [
            "a2a4",
            "h7h5",
            "a4a5",
            "h5h4",
            "a5a6",
            "h4h3",
            "a6b7",
            "h3g2",
          ],
          coordinates: true,
          evaluation: true,
          flipped: false,
        },
      }),
    );
  });
  await page.goto(site);
  await page.locator("[data-square=b7]").click();
  await page.locator("[data-square=a8]").click();
  await expect(
    page.getByRole("group", { name: "Promote pawn" }).getByRole("button"),
  ).toHaveCount(5);
  await expect(page.locator("[data-square=a8]")).toHaveAccessibleName(
    "a8, black rook",
  );
  expect(
    (await page.locator(".sr-only").textContent())?.match(/a8/g),
  ).toHaveLength(1);
  await expect(
    page.getByRole("button", { name: "Queen", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("[data-square=b7]")).toBeFocused();
  await page.locator("[data-square=a8]").click();
  await page.getByRole("button", { name: "Knight", exact: true }).click();
  await expect(page.locator("[data-square=a8]")).toBeFocused();
  await expect(page.locator("[data-square=a8]")).toHaveAccessibleName(
    "a8, white knight",
  );
});

test("blocked storage retains the game across navigation and warns in the panel", async ({
  page,
  site,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    }),
  );
  await page.goto(site);
  await expect(page.locator("aside")).toContainText(
    "Reloading may lose your progress.",
  );
  await page.locator("[data-square=e2]").click();
  await page.locator("[data-square=e4]").click();
  await page.getByRole("link", { name: "Vision" }).click();
  await expect(page.locator("h1")).toHaveText("Vision");
  await page.getByRole("link", { name: "Open Board" }).click();
  await expect(page.locator("[data-square=e4]")).toHaveAccessibleName(
    "e4, white pawn",
  );
});

test("legal destinations have visible dots and occupied squares have capture rings", async ({
  page,
  site,
}) => {
  await page.goto(site);
  for (const square of ["e2", "e4", "d7", "d5", "e4"])
    await page.locator("[data-square=" + square + "]").click();
  const marker = async (square: string) =>
    page.locator("[data-square=" + square + "]").evaluate((element) => {
      const style = getComputedStyle(element, "::after");
      return {
        width: parseFloat(style.width) / element.clientWidth,
        height: parseFloat(style.height) / element.clientHeight,
        border: parseFloat(style.borderTopWidth),
        layer: Number(style.zIndex),
        pieceLayer: Number(
          getComputedStyle(element.querySelector("img") ?? element).zIndex,
        ),
      };
    });
  const empty = await marker("e5");
  expect(empty.width).toBeGreaterThan(0.18);
  expect(empty.height).toBeGreaterThan(0.18);
  await page.waitForFunction(
    () =>
      !document.querySelector(".sliding") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const occupied = await marker("d5");
  expect(occupied.width).toBeGreaterThan(0.8);
  expect(occupied.height).toBeGreaterThan(0.8);
  expect(occupied.border).toBeGreaterThanOrEqual(2);
  expect(occupied.layer).toBeGreaterThan(occupied.pieceLayer);
});

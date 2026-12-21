import { test, expect } from "./site";

test("restores decisions and the final position across reloads", async ({
  page,
  site,
}) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto(site + "#puzzles");
  const sq = (s: string) => page.locator('[data-square="' + s + '"]');
  await expect(sq("d5")).toHaveAccessibleName("d5, white queen");
  await expect(page.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  for (const s of ["a3", "b4"]) await sq(s).click();
  await expect(page.getByText("Try again.", { exact: false })).toBeVisible();
  await expect(sq("a3")).toHaveAccessibleName("a3, black queen");
  await page.getByRole("button", { name: "Flip board" }).click();
  await page.getByRole("switch", { name: "Board coordinates" }).click();
  await page.evaluate(() => {
    const at = (square: string) =>
      document
        .querySelector('[data-square="' + square + '"]')
        ?.getAttribute("aria-label");
    const observer = new MutationObserver(() => {
      if (at("c1") !== "c1, black queen") return;
      if (at("d2") === "d2, white rook")
        document.body.dataset.puzzlePlayer = "seen";
      if (at("d1") === "d1, white rook") {
        document.body.dataset.puzzleOrder =
          document.body.dataset.puzzlePlayer === "seen"
            ? "ordered"
            : "reply-first";
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector("main")!, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-label"],
    });
  });
  for (const s of ["a3", "c1"]) await sq(s).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-puzzle-order",
    "ordered",
  );
  await expect(sq("d1")).toHaveAccessibleName("d1, white rook");
  await page.reload();
  await expect(page.locator("[data-square]").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await expect(
    page.getByRole("switch", { name: "Board coordinates" }),
  ).not.toBeChecked();
  for (const s of ["c1", "d1"]) await sq(s).click();
  await page.reload();
  await expect(sq("e1")).toHaveAccessibleName("e1, white knight");
  for (const s of ["d1", "e1"]) await sq(s).click();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.getByLabel("Target rating").fill("501");
  await page.getByRole("button", { name: "New puzzle" }).click();
  await expect(page.getByText("Puzzle · 501 Elo")).toBeVisible();
  await page.getByRole("button", { name: "Clear puzzle" }).click();
  await expect(page.locator(".pc.sliding")).toHaveCount(0);
  await expect(page.getByLabel("Target rating")).toHaveValue("500");
  await expect(
    page.getByRole("switch", { name: "Board coordinates" }),
  ).toBeChecked();
});

test("loads the catalog and requires the supplied promotion", async ({
  page,
  site,
}) => {
  await page.addInitScript(() => {
    const key = "chesscape:/chesscape/:puzzles";
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        value: {
          id: "iRnlW",
          target: 597,
          ply: 1,
          flipped: false,
          coordinates: true,
          evaluation: false,
        },
      }),
    );
  });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/puzzles.json", async (route) => {
    await pending;
    const response = await route.fetch();
    const rows = await response.json();
    await route.fulfill({
      json: rows.filter((row: { id: string }) => row.id === "iRnlW"),
    });
  });
  await page.goto(site + "#puzzles");
  await expect(page.getByText("Loading puzzle")).toBeVisible();
  release();
  await expect(page.locator('[data-square="e7"]')).toHaveAccessibleName(
    "e7, white pawn",
  );
  for (const piece of ["Knight", "Queen"]) {
    for (const s of ["e7", "e8"])
      await page.locator('[data-square="' + s + '"]').click();
    await page.getByRole("button", { name: piece, exact: true }).click();
    if (piece === "Knight")
      await expect(page.getByText(/Try again/)).toBeVisible();
  }
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New puzzle" }).click();
  await expect(page.locator('[data-square="e7"]')).toHaveAccessibleName(
    "e7, white pawn",
  );
  await expect(page.locator(".pc.sliding")).toHaveCount(0);
});

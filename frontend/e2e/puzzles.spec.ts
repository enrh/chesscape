import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const rows: { id: string; rating: number }[] = JSON.parse(
  readFileSync("../puzzles.json", "utf8"),
);
const square = (page: Page, name: string) =>
  page.locator('[data-square="' + name + '"]');
async function open(page: Page, id: string) {
  const eligible = rows.filter((p) => p.rating <= 550);
  const roll = (eligible.findIndex((p) => p.id === id) + 0.5) / eligible.length;
  await page.addInitScript((r) => {
    Math.random = () => r;
  }, roll);
  await page.goto("./#puzzles");
  await expect(page.locator("aside small")).toContainText(id);
}
test("setup, persisted feedback, completion and next puzzle", async ({
  page,
}) => {
  await open(page, "haGiN");
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await expect(square(page, "d5")).toHaveAccessibleName("d5, Black bishop");
  await expect(square(page, "e6")).toHaveAccessibleName("e6, empty");
  await square(page, "d4").click();
  await square(page, "d3").click();
  await expect(
    page.getByText("That move is outside the puzzle line."),
  ).toBeVisible();
  await page.getByLabel("Target rating").selectOption("1500");
  await page.reload();
  await expect(
    page.getByText("That move is outside the puzzle line."),
  ).toBeVisible();
  await expect(page.getByLabel("Target rating")).toHaveValue("1500");
  await square(page, "d4").click();
  await square(page, "g7").click();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.reload();
  await expect(square(page, "g7")).toHaveAccessibleName("g7, White queen");
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.matches(".piece")) document.body.dataset.pieceAnimated = "yes";
      return animate.apply(this, args);
    };
  });
  await page.getByRole("button", { name: "Next puzzle" }).click();
  await expect(page.locator("aside small")).not.toContainText("haGiN");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  expect(
    await page.locator("body").getAttribute("data-piece-animated"),
  ).toBeNull();
});
test("another legal mate leaves the position unchanged", async ({ page }) => {
  await open(page, "5VimD");
  await square(page, "e1").click();
  await square(page, "e8").click();
  await expect(
    page.getByText("That move is outside the puzzle line."),
  ).toBeVisible();
  await expect(square(page, "e1")).toHaveAccessibleName("e1, White rook");
  await expect(square(page, "e8")).toHaveAccessibleName("e8, Black rook");
});
test("Black orientation, atomic step and reload during animation", async ({
  page,
}) => {
  await open(page, "CyQ6i");
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await page.getByRole("button", { name: "Flip board" }).click();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 500));
  await square(page, "a3").click();
  await square(page, "c1").click();
  await expect(square(page, "c1")).toHaveAccessibleName("c1, Black queen");
  await expect(square(page, "d2")).toHaveAccessibleName("d2, White rook");
  await expect(square(page, "a3")).toBeDisabled();
  await page.reload();
  await expect(square(page, "d1")).toHaveAccessibleName("d1, White rook");
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await expect(
    page.getByRole("heading", { name: "Black to play" }),
  ).toBeVisible();
  await page.evaluate(() => localStorage.setItem("other-activity", "keep"));
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear saved activity" }).click();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.endsWith(":puzzles")),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() => localStorage.getItem("other-activity")),
  ).toBe("keep");
});

test("both automatic replies animate in sequence and unlock the next move", async ({
  page,
}) => {
  await open(page, "CyQ6i");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 500));
  for (const [from, to, replyFrom, replyTo, replyPiece] of [
    ["a3", "c1", "d2", "d1", "White rook"],
    ["c1", "d1", "f3", "e1", "White knight"],
  ]) {
    await square(page, from).click();
    await square(page, to).click();
    await expect(square(page, to)).toHaveAccessibleName(to + ", Black queen");
    await expect(square(page, replyFrom)).toHaveAccessibleName(
      replyFrom + ", " + replyPiece,
    );
    await expect(square(page, to)).toBeDisabled();
    await page.clock.runFor(210);
    await expect(square(page, replyTo)).toHaveAccessibleName(
      replyTo + ", " + replyPiece,
    );
    await expect(square(page, to)).toBeDisabled();
    await page.clock.runFor(200);
    await expect(square(page, to)).toBeEnabled();
  }
  await square(page, "d1").click();
  await square(page, "e1").click();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
});

test("presentation changes preserve pending and completed engine feedback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      override postMessage(message: unknown) {
        if (message === "uci") {
          const root = document.documentElement;
          root.dataset.searches = String(
            Number(root.dataset.searches || 0) + 1,
          );
          window.addEventListener(
            "start-puzzle-engine",
            () => super.postMessage(message),
            { once: true },
          );
        } else super.postMessage(message);
      }
    };
  });
  await open(page, "haGiN");
  const searches = () => page.locator("html").getAttribute("data-searches");
  expect(await searches()).toBeNull();
  await square(page, "d4").click();
  await square(page, "g7").click();
  await page.getByRole("button", { name: "Flip board" }).click();
  expect(await searches()).toBe("1");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("start-puzzle-engine")),
  );
  const badge = square(page, "g7").getByRole("img", { name: "Excellent" });
  await expect(badge).toBeVisible({ timeout: 20000 });
  await page.getByRole("switch", { name: "Coordinates" }).click();
  await expect(badge).toBeVisible();
  expect(await searches()).toBe("1");
  await page.getByRole("switch", { name: "Move evaluation" }).click();
  await expect(badge).toHaveCount(0);
});

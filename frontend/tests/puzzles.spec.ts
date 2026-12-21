import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Puzzle } from "../src/modes/puzzles/model";
const data: Puzzle[] = JSON.parse(
  readFileSync(new URL("../../puzzles.json", import.meta.url), "utf8"),
);
test("solve IxSSN from its highlighted setup, resume, reset and advance", async ({
  page,
}, info) => {
  await page.route("**/puzzles.json", (route) =>
    route.fulfill({
      json: data
        .filter((p) => p.id === "IxSSN" || p.rating === 801)
        .sort((a, b) => Number(b.id === "IxSSN") - Number(a.id === "IxSSN")),
    }),
  );
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto("/#puzzles");
  const sq = (s: string) => page.locator(`[data-square="${s}"]`);
  const move = async (from: string, to: string) => {
    for (const id of [from, to])
      if (info.project.name === "mobile") await sq(id).tap();
      else await sq(id).click();
  };
  await expect(page.getByText("IxSSN")).toBeVisible();
  await expect(sq("e6")).toHaveClass(/from/);
  await expect(sq("g7")).toHaveClass(/to/);
  await expect(
    page.getByRole("switch", { name: "Move evaluation" }),
  ).toHaveAttribute("aria-checked", "false");
  await move("h7", "g7");
  await expect(page.getByText("Try again.", { exact: true })).toBeVisible();
  await expect(page.locator(".message .icon")).toHaveCSS("color", "rgb(255, 102, 102)");
  await expect(sq("h7").locator("img")).toBeVisible();
  await move("h7", "g7");
  await expect(page.locator(".panel [role=status]")).toContainText(
    "Incorrect attempt 2.",
  );
  await move("h7", "h8");
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await expect(page.getByText("Checkmate with Qh8#.")).toBeVisible();
  await page.reload();
  await expect(sq("h8").locator("img")).toBeVisible();
  await page.getByRole("button", { name: "Reset puzzle" }).click();
  await expect(sq("e6")).toHaveClass(/from/);
  await move("h7", "h8");
  await expect(
    page.locator(".row").filter({ hasText: "Solved" }).locator("code"),
  ).toHaveText("1");
  await page.getByRole("button", { name: "Next puzzle" }).click();
  await expect(page.getByText("IxSSN")).toHaveCount(0);
});

test("promote a pawn, change difficulty and resume a black-side combination", async ({
  page,
}, info) => {
  const promotion = data.find((p) => p.id === "43col")!;
  const combination = data.find((p) => p.id === "CyQ6i")!;
  await page.route("**/puzzles.json", (route) =>
    route.fulfill({ json: [promotion, combination] }),
  );
  await page.goto("/#puzzles");
  const square = (id: string) => page.locator(`[data-square="${id}"]`);
  await square("d7").click();
  await square("d8").click();
  const cancel = page.getByRole("button", { name: "Cancel" });
  if (info.project.name === "mobile") await cancel.tap();
  else await cancel.click();
  await expect(square("d7").locator("img")).toHaveAttribute("src", /pawn/);
  await expect(
    page.getByRole("button", { name: "queen", exact: true }),
  ).toHaveCount(0);
  await square("d7").click();
  await square("d8").click();
  await page.getByRole("button", { name: "queen", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
  await page.getByLabel("Difficulty").selectOption("500");
  await expect(page.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await square("a3").click();
  await square("c1").click();
  await page.reload();
  await expect(square("d1")).toHaveClass(/to/);
  await expect(square("d1").locator("img")).toHaveAttribute(
    "src",
    /white-rook/,
  );
  await expect(
    page.getByRole("heading", { name: "Black to move" }),
  ).toBeVisible();
});

test("animates the accepted move and automatic reply in order", async ({
  page,
}) => {
  await page.route("**/puzzles.json", (route) =>
    route.fulfill({
      json: data.filter((p) => ["IxSSN", "CyQ6i"].includes(p.id)),
    }),
  );
  await page.goto("/#puzzles");
  await page.getByLabel("Difficulty").selectOption("500");
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const result = animate.apply(this, args);
      const square = this.closest<HTMLElement>("[data-square]")?.dataset.square;
      if (square)
        queueMicrotask(() => {
          const log = document.body.dataset.sequence || "";
          document.body.dataset.sequence =
            log +
            square +
            ":" +
            document.querySelector(".panel h2")?.textContent +
            "|";
        });
      return result;
    };
  });
  const square = (id: string) => page.locator(`[data-square="${id}"]`);
  await square("a3").click();
  await square("c1").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-sequence",
    "c1:White replies automatically|d1:Black to move|",
  );
  await expect(square("d1").locator("img")).toHaveAttribute(
    "src",
    /white-rook/,
  );
  await expect(page.locator(".message .icon")).toHaveCSS("color", "rgb(102, 255, 204)");
  await square("c1").click();
  await square("d1").click();
  await expect(square("e1")).toHaveClass(/to/);
  await square("d1").click();
  await square("e1").click();
  await expect(
    page.getByRole("heading", { name: "Puzzle solved" }),
  ).toBeVisible();
});

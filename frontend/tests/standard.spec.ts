import { test, expect, type Page } from "@playwright/test";
const sq = (page: Page, id: string) => page.locator(`[data-square="${id}"]`);
test("play, resume, reset and clear with responsive geometry", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Open Board" })).toBeVisible();
  const board = page.locator(".board");
  await expect(board.locator("img")).toHaveCount(32);
  const b = (await board.boundingBox())!,
    panel = (await page.locator(".panel").boundingBox())!;
  expect(Math.abs(b.width - b.height)).toBeLessThan(1);
  if (info.project.name === "mobile")
    expect(panel.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
  else expect(panel.x).toBeGreaterThanOrEqual(b.x + b.width - 1);
  const play = async (id: string) =>
    info.project.name === "mobile" ? sq(page, id).tap() : sq(page, id).click();
  await play("e2");
  await expect(sq(page, "e4").locator(".dot")).toBeVisible();
  await play("e4");
  await expect(sq(page, "e2")).toHaveClass(/from/);
  await expect(sq(page, "e4")).toHaveClass(/to/);
  await expect(
    page.getByRole("cell", { name: "e4", exact: true }),
  ).toBeVisible();
  await sq(page, "e7").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(sq(page, "e5")).toBeFocused();
  await expect(sq(page, "e5")).toHaveClass(/to/);
  await sq(page, "g1").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(board.locator(".selected")).toHaveCount(0);
  await page.getByRole("button", { name: "Flip board" }).click();
  await page.getByRole("switch", { name: "Coordinates" }).click();
  await page.reload();
  await expect(board.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await expect(board.locator(".rank")).toHaveCount(0);
  await expect(sq(page, "e5").locator("img")).toBeVisible();
  await page.getByRole("button", { name: "Reset board" }).click();
  await expect(sq(page, "e7").locator("img")).toBeVisible();
  await expect(board.locator(".file")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear activity" }).click();
  await expect(board.locator(".rank")).toHaveCount(8);
  await expect(board.locator(".sq").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
});
test("pointer drag commits a move", async ({ page }) => {
  await page.goto("/");
  const start = (await sq(page, "g1").boundingBox())!,
    end = (await sq(page, "f3").boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(sq(page, "f3").locator("img")).toHaveAttribute(
    "src",
    /white-knight/,
  );
});
test("promotion waits for choice and allows cancellation", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/:open",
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
          evaluation: false,
          orientation: "white",
        },
      }),
    );
  });
  await page.goto("/");
  await sq(page, "b7").click();
  await sq(page, "a8").click();
  await expect(page.locator("[data-promotion]").first()).toBeFocused();
  for (const name of ["queen", "rook", "bishop", "knight"])
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  for (const width of [320, 821]) {
    await page.setViewportSize({ width, height: 900 });
    const panel = (await page.locator(".panel").boundingBox())!;
    const buttons = page.locator('[data-promotion], [data-action="cancel-promotion"]');
    for (const button of await buttons.all()) {
      const bounds = (await button.boundingBox())!;
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(Math.min(width, panel.x + panel.width));
    }
  }
  await expect(sq(page, "b7").locator("img")).toHaveAttribute(
    "src",
    /white-pawn/,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByText("Promote pawn")).toHaveCount(0);
  await sq(page, "b7").click();
  await sq(page, "a8").click();
  await page.getByRole("button", { name: "knight", exact: true }).click();
  await expect(sq(page, "a8").locator("img")).toHaveAttribute(
    "src",
    /white-knight/,
  );
});

test("castling slides both pieces and honors reduced motion", async ({
  page,
}, info) => {
  const reduced = info.project.name === "mobile";
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "chesscape:/:open",
      JSON.stringify({
        version: 1,
        value: {
          moves: ["g1f3", "g8f6", "g2g3", "g7g6", "f1g2", "f8g7"],
          coordinates: true,
          evaluation: false,
          orientation: "white",
        },
      }),
    );
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      this.setAttribute("data-animated", "true");
      return animate.apply(this, args);
    };
  });
  await page.goto("/");
  await sq(page, "e1").click();
  await sq(page, "g1").click();
  for (const id of ["f1", "g1"])
    await expect(sq(page, id).locator("img[data-animated]")).toHaveCount(
      reduced ? 0 : 1,
    );
  await expect(
    page.getByRole("cell", { name: "O-O", exact: true }),
  ).toBeVisible();
});
test("storage failures retain progress across route disposal", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("Storage unavailable");
    };
  });
  await page.goto("/");
  await sq(page, "e2").click();
  await sq(page, "e4").click();
  await page.getByRole("link", { name: "Vision" }).click();
  await expect(
    page.getByRole("heading", { name: "Vision", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open Board" }).click();
  await expect(page.locator(".panel .storage-warning")).toBeVisible();
  await expect(sq(page, "e4").locator("img")).toHaveAttribute(
    "src",
    /white-pawn/,
  );
});
test("fast evaluation preserves the moving image and live status element", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      const square = this.parentElement;
      animation.pause();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          document.body.dataset.slidePreserved = String(
            this.isConnected &&
              this.parentElement === square &&
              this.getAnimations().includes(animation),
          );
          animation.play();
        }),
      );
      return animation;
    };
  });
  await page.goto("/");
  const live = await page
    .locator(".panel [role=status]")
    .first()
    .elementHandle();
  await sq(page, "e2").click();
  await sq(page, "e4").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-slide-preserved",
    "true",
  );
  expect(
    await live!.evaluate(
      (el) => el.isConnected && el.textContent === "Black to move",
    ),
  ).toBe(true);
});
test("last move and capture ring coexist and en passant is marked as a capture", async ({
  page,
}) => {
  await page.goto("/");
  for (const square of ["e2", "e4", "d7", "d5", "e4"])
    await sq(page, square).click();
  const capture = sq(page, "d5");
  await expect(capture).toHaveAccessibleDescription(/Capture/);
  expect(
    await capture.evaluate((el) => [
      getComputedStyle(el, "::before").borderTopStyle,
      getComputedStyle(el, "::after").content,
    ]),
  ).toEqual(["dashed", '""']);
  await sq(page, "e4").click();
  await sq(page, "e4").click();
  await sq(page, "e5").click();
  await sq(page, "f7").click();
  await sq(page, "f5").click();
  await sq(page, "e5").click();
  await expect(sq(page, "f6")).toHaveAccessibleDescription(/Capture/);
  await expect(sq(page, "e5")).toHaveAccessibleDescription(/Selected/);
  await expect(sq(page, "e6")).toHaveAccessibleDescription(/Legal destination/);
});
test("right clicks and secondary touch cannot move pieces", async ({
  page,
}) => {
  await page.goto("/");
  await sq(page, "e2").click({ button: "right" });
  await expect(page.locator(".sq.selected")).toHaveCount(0);
  await sq(page, "e2").dispatchEvent("pointerdown", {
    pointerType: "touch",
    isPrimary: false,
    pointerId: 42,
    button: 0,
  });
  await sq(page, "e4").dispatchEvent("pointerup", {
    pointerType: "touch",
    isPrimary: false,
    pointerId: 42,
    button: 0,
  });
  await expect(sq(page, "e2").locator("img")).toHaveCount(1);
  await expect(page.locator(".sq.selected")).toHaveCount(0);
});

for (const initial of ["Open Board", "Puzzles"]) {
  test("hashless history entry remembers " + initial, async ({ page }) => {
    if (initial === "Puzzles") {
      await page.goto("/#puzzles");
      await expect(page.locator("h1")).toHaveText(initial);
    }
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText(initial);
    await page.locator('nav a[href="#vision"]').click();
    await expect(page.locator("h1")).toHaveText("Vision");
    await page.goBack();
    await expect(page.locator("h1")).toHaveText(initial);
    await page.goForward();
    await expect(page.locator("h1")).toHaveText("Vision");
  });
}

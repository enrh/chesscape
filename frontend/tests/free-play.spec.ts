import { test, expect } from "@playwright/test";

test("free moves survive navigation and reload, then restore, reset and clear", async ({
  page,
}, info) => {
  await page.goto("/");
  const sq = (id: string) => page.locator(`[data-square="${id}"]`);
  const play = async (...ids: string[]) => {
    for (const id of ids) {
      if (info.project.name === "mobile") await sq(id).tap();
      else await sq(id).click();
    }
  };
  const validation = page.getByRole("switch", { name: "Move validation" });
  await play("e2", "e4");
  await validation.click();
  await expect(
    page.getByRole("switch", { name: "Move evaluation" }),
  ).toBeDisabled();
  await validation.click();
  await expect(validation).toBeChecked();
  await validation.click();
  await play("h8", "g1");
  await expect(sq("h8")).toHaveAccessibleName("h8 black rook");
  await play("h8", "e2", "e4", "h8");
  await expect(sq("h8")).toHaveAccessibleName("h8 white pawn");
  await expect(sq("e2")).toHaveAccessibleName("e2 black rook");
  await page.getByRole("link", { name: "Vision" }).click();
  await page.getByRole("link", { name: "Open Board" }).click();
  await page.reload();
  await expect(sq("h8")).toHaveClass(/to/);
  await validation.click();
  const cancel = page.getByRole("button", { name: "Cancel", exact: true });
  await expect(cancel).toBeFocused();
  if (info.project.name === "mobile") await cancel.tap();
  else await page.keyboard.press("Escape");
  await expect(validation).not.toBeChecked();
  await validation.click();
  await page.getByRole("button", { name: "Restore position" }).click();
  await expect(sq("h8")).toHaveAccessibleName("h8 black rook");
  await expect(sq("e4")).toHaveAccessibleName("e4 white pawn");
  await expect(
    page.getByRole("heading", { name: "Black to move" }),
  ).toBeVisible();
  await validation.click();
  await play("h8", "f5");
  await page.getByRole("button", { name: "Reset board" }).click();
  await expect(validation).not.toBeChecked();
  await expect(sq("e2")).toHaveAccessibleName("e2 white pawn");
  await page.evaluate(() =>
    localStorage.setItem("chesscape:/:vision", "sentinel"),
  );
  await page.getByRole("button", { name: "Clear activity" }).click();
  await expect(validation).toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem("chesscape:/:vision")),
  ).toBe("sentinel");
});

test("entering free play terminates a pending evaluation and suspends searches", async ({
  page,
}) => {
  await page.route("**/engine/*.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "onmessage = () => {}",
    }),
  );
  await page.addInitScript(() => {
    const Native = Worker;
    let workers = 0;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        document.body.dataset.workers = String(++workers);
      }
      terminate() {
        document.body.dataset.terminated = "true";
        super.terminate();
      }
    };
  });
  await page.goto("/");
  const sq = (id: string) => page.locator(`[data-square="${id}"]`);
  await sq("a2").click();
  await sq("a3").click();
  await expect(page.locator("body")).toHaveAttribute("data-workers", "1");
  await page.getByRole("switch", { name: "Move validation" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-terminated", "true");
  await sq("e8").click();
  await sq("e5").click();
  await expect(sq("e5")).toHaveClass(/to/);
  await expect(page.locator("body")).toHaveAttribute("data-workers", "1");
  await expect(page.locator("[data-quality]")).toHaveCount(0);
});

test("a free king slide leaves stationary rooks in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      this.setAttribute("data-slid", "true");
      return animate.apply(this, args);
    };
  });
  await page.goto("/");
  await page.getByRole("switch", { name: "Move validation" }).click();
  const sq = (id: string) => page.locator(`[data-square="${id}"]`);
  for (const id of ["f1", "b4", "a1", "f1", "g1", "a3"]) await sq(id).click();
  await sq("f1")
    .locator("img")
    .evaluate((el) => el.removeAttribute("data-slid"));
  await sq("e1").click();
  await sq("g1").click();
  await expect(sq("g1").locator("img")).toHaveAttribute("data-slid", "true");
  await expect(sq("f1").locator("img")).not.toHaveAttribute(
    "data-slid",
    "true",
  );
  await expect(sq("h1")).toHaveAccessibleName("h1 white rook");
  await expect(sq("f1")).toHaveAccessibleName("f1 white rook");
});

test("free transitions preserve legal markers without replaying a slide", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.parentElement?.dataset.square === "e4") {
        const count = Number(document.body.dataset.slides || 0);
        document.body.dataset.slides = String(count + 1);
      }
      return animate.apply(this, args);
    };
  });
  await page.goto("/");
  const sq = (id: string) => page.locator(`[data-square="${id}"]`);
  const validation = page.getByRole("switch", { name: "Move validation" });
  await sq("e2").click();
  await sq("e4").click();
  await expect(page.locator("body")).toHaveAttribute("data-slides", "1");
  await validation.click();
  await expect(sq("e4")).toHaveClass(/to/);
  await expect(
    page.getByRole("switch", { name: "Move evaluation" }),
  ).toHaveClass(/muted/);
  await validation.click();
  await validation.click();
  await sq("a1").click();
  await sq("a3").click();
  await validation.click();
  const restore = page.getByRole("button", { name: "Restore position" });
  await expect(restore).toHaveClass(/primary/);
  await restore.click();
  await expect(sq("e4")).toHaveClass(/to/);
  await expect(page.locator("body")).toHaveAttribute("data-slides", "1");
});

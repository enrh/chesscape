import { expect, test, type Locator } from "@playwright/test";

async function checkContrast(control: Locator, surface = control) {
  async function checkColors() {
    const colors = await surface.evaluate(element => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        foregrounds: [style.color, ...Array.from(element.querySelectorAll(".icon"), icon => getComputedStyle(icon).stroke)],
      };
    });
    function luminance(rgb: string) {
      const channels = rgb.match(/[\d.]+/g)!.map(Number).map(channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    }
    const background = luminance(colors.background);
    for (const color of colors.foregrounds) {
      const foreground = luminance(color);
      expect((Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  }
  await checkColors();
  await control.focus();
  await checkColors();
  await control.hover();
  await checkColors();
}

test("accent-filled controls retain readable text and icons during interaction", async ({ page }) => {
  await page.goto("/#puzzles");
  await checkContrast(page.getByRole("button", { name: "Next puzzle" }));

  await page.goto("/#open");
  const validation = page.locator('[data-action="validation"]');
  await validation.click();
  for (const square of ["c2", "c5"]) await page.locator(`[data-square="${square}"]`).click();
  await validation.click();
  await checkContrast(page.getByRole("button", { name: "Restore position" }));

  await page.goto("/#vision");
  const side = page.getByRole("button", { pressed: true }).filter({ has: page.locator(".chosen") });
  await checkContrast(side, side.locator(".chosen"));

  await page.route("**/ready", route => route.fulfill({ status: 204 }));
  await page.goto("/#agents");
  const start = page.locator('[data-action="start"]');
  await checkContrast(start);
  await start.click();
  await page.locator('[data-action="reset"]').click();
  await checkContrast(page.getByRole("button", { name: "Replace and play" }));
});

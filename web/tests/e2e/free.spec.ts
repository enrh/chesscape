import { expect, test } from "./site";

test("explore, cancel, reload, resume and reset", async ({ page, site }) => {
  await page.goto(site);
  const validate = page.getByRole("switch", { name: "Validate moves" });
  const evaluation = page.getByRole("switch", { name: "Move evaluation" });
  const cell = (s: string) => page.locator('[data-square="' + s + '"]');
  await cell("e2").click();
  await cell("e4").click();
  await validate.click();
  await expect(evaluation).toBeDisabled();
  await expect(evaluation).not.toBeChecked();
  await validate.click();
  await expect(page.getByRole("heading", { name: "Black to move" })).toBeVisible();
  await validate.click();
  await cell("a8").click();
  await cell("a2").click();
  await expect(cell("a8")).toHaveAccessibleName("a8, black rook");
  for (const square of ["a8", "a6", "a2", "a8"]) await cell(square).click();
  await page.reload();
  await expect(cell("a8")).toHaveAccessibleName("a8, white pawn");
  await expect(cell("a8")).toHaveClass(/arrival/);
  await validate.click();
  await expect(page.getByText(/Discard free moves.*after 1. e4/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(cell("a8")).toHaveAccessibleName("a8, white pawn");
  await validate.click();
  await page.getByRole("button", { name: "Resume saved game" }).click();
  await expect(cell("a8")).toHaveAccessibleName("a8, black rook");
  await expect(page.getByRole("heading", { name: "Black to move" })).toBeVisible();
  await expect(evaluation).toBeChecked();
  await validate.click();
  await cell("e4").click();
  await cell("e5").click();
  await page.getByRole("button", { name: "Reset board" }).click();
  await page.reload();
  await expect(validate).toBeChecked();
  await expect(cell("e2")).toHaveAccessibleName("e2, white pawn");
});

for (const scenario of [
  { name: "castling", moves: ["e2e4","e7e5","g1f3","b8c6","f1e2","g8f6"], after: ["e1","g1"], square: "f1", piece: "white rook" },
  { name: "en passant", moves: ["e2e4","a7a5","e4e5","d7d5"], after: ["e5","d6"], square: "d5", piece: "empty" },
  { name: "repetition", moves: ["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1"], after: ["f6","g8"], square: "g8", piece: "black knight" },
]) {
  test("restores " + scenario.name + " after free edits and reload", async ({ page, site }) => {
    await page.goto(site);
    await page.evaluate(moves => {
      localStorage.setItem("chesscape:/chesscape/:open", JSON.stringify({ version: 1, value: { moves, coordinates: true, flipped: false, evaluation: true } }));
    }, scenario.moves);
    await page.reload();
    const toggle = page.getByRole("switch", { name: "Validate moves" });
    const cell = (s: string) => page.locator('[data-square="' + s + '"]');
    await toggle.click();
    await cell("a1").click();
    await cell("c4").click();
    await page.reload();
    await toggle.click();
    await page.getByRole("button", { name: "Resume saved game" }).click();
    for (const square of scenario.after) await cell(square).click();
    await expect(cell(scenario.square)).toHaveAccessibleName(scenario.square + ", " + scenario.piece);
    if (scenario.name === "repetition") await expect(page.getByRole("heading", {name: "Draw by threefold repetition"})).toBeVisible();
  });
}

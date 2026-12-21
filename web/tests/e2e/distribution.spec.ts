import { expect, staticServer, test } from "./site";

test.use({ serviceWorkers: "allow" });
test("both installations survive an incomplete upgrade and reload offline", async ({ page, context }) => {
  let roster = "first";
  let damaged = false;
  const server = await staticServer((path, bytes) => {
    if (damaged && path === "/chesscape/sw.js")
      return Buffer.from(bytes.toString().replace('const version = "', 'const version = "upgrade-'));
    if (damaged && path === "/chesscape/puzzles.json") return Buffer.from("broken");
    return bytes;
  }, () => JSON.stringify([roster]));
  try {
    for (const path of ["second", "chesscape"]) {
      await page.goto(server.origin + "/" + path + "/");
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    }
    const cachesBefore = await page.evaluate(() => caches.keys());
    expect(cachesBefore).toHaveLength(2);
    const probe = () => page.evaluate(async () => (await fetch("./api/agents")).json());
    expect(await probe()).toEqual(["first"]);
    roster = "second";
    expect(await probe()).toEqual(["second"]);
    damaged = true;
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const end = new Promise(resolve => registration.addEventListener("updatefound", () => {
        const worker = registration.installing!;
        worker.addEventListener("statechange", () => {
          if (["installed", "redundant"].includes(worker.state)) resolve(worker.state);
        });
      }, { once: true }));
      await registration.update();
      return end;
    });
    expect(state).toBe("redundant");
    expect(await page.evaluate(() => caches.keys())).toEqual(cachesBefore);
    await context.setOffline(true);
    for (const path of ["chesscape", "second"]) {
      await page.goto(server.origin + "/" + path + "/#vision");
      await page.reload();
      await expect(page.getByRole("heading", { name: "Vision", exact: true })).toBeVisible();
      expect(await page.evaluate(async () => (await (await fetch("./puzzles.json")).json()).length)).toBe(5000);
      expect(await page.evaluate(async () => {
        try { await fetch("./api/agents"); return false; } catch { return true; }
      })).toBe(true);
    }
  } finally { await server.close(); }
});

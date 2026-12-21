import { test as base, expect, type Page } from "@playwright/test";
import { createServer } from "node:http";
import {
  cp,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { resolve, extname, sep, join } from "node:path";
import type { AddressInfo } from "node:net";

type Site = {
  url: string;
  fallback: number;
  dist: string;
  corrupt: boolean;
};
const test = base.extend<{ site: Site }>({
  site: async ({}, use) => {
    const dist = resolve(process.env.CHESSCAPE_DIST || "dist");
    const mime: Record<string, string> = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "application/javascript",
      ".wasm": "application/wasm",
      ".svg": "image/svg+xml",
      ".json": "application/json",
    };
    const site = { url: "", fallback: 404, dist, corrupt: false };
    const server = createServer(async (req, res) => {
      const path = new URL(req.url!, "http://localhost").pathname;
      if (path === "/observer") {
        res
          .writeHead(200, { "Content-Type": "text/html" })
          .end("<title>Observer</title>");
        return;
      }
      const file = resolve(
        site.dist,
        path.slice("/chesscape/".length) || "index.html",
      );
      if (
        !path.startsWith("/chesscape/") ||
        !file.startsWith(site.dist + sep)
      ) {
        res.writeHead(404).end();
        return;
      }
      try {
        let bytes = await readFile(file);
        if (file.endsWith("/agents.json") && site.corrupt)
          bytes = Buffer.from("[]");
        res
          .writeHead(200, {
            "Content-Type": mime[extname(file)] || "text/plain",
            "Cache-Control": "no-store",
          })
          .end(bytes);
      } catch {
        res
          .writeHead(site.fallback, { "Content-Type": "text/html" })
          .end("<html>Pages fallback</html>");
      }
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    site.url =
      "http://127.0.0.1:" +
      (server.address() as AddressInfo).port +
      "/chesscape/";
    try {
      await use(site);
    } finally {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    }
  },
});
test.use({ serviceWorkers: "allow" });

async function installed(page: Page) {
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
}

const game = {
  opponent: "pip",
  moves: ["e2e4", "e7e5"],
  color: "white",
  orientation: "white",
  commentary: true,
  activity: true,
  coordinates: true,
  evaluation: true,
};
async function roster(page: Page) {
  await expect(page.locator(".availability")).toContainText("unavailable");
  const buttons = page.locator(".people button");
  await expect(page.getByRole("button")).toHaveCount(12);
  for (const button of await buttons.all()) {
    await button.click();
    const id = await button.getAttribute("data-id");
    await expect(page.locator(".agent-figure")).toHaveAttribute(
      "src",
      new RegExp(id + "-figure.svg$"),
    );
    for (const art of [button.locator("img"), page.locator(".agent-figure")])
      await expect
        .poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
  }
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("chesscape:/chesscape/:agents")!).value
          .game,
    ),
  ).toEqual(game);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

for (const fallback of [404, 200])
  test(
    "Pages roster and offline practice, readiness " + fallback,
    async ({ page, site, context }, info) => {
      test.setTimeout(90_000);
      site.fallback = fallback;
      await page.addInitScript((game) => {
        const key = "chesscape:/chesscape/:agents";
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem(
            key,
            JSON.stringify({ version: 1, value: { game } }),
          );
          sessionStorage.setItem("seeded", "true");
        }
      }, game);
      const ready = page.waitForResponse((r) => r.url() === site.url + "ready");
      await page.goto(site.url + "#agents");
      expect((await ready).status()).toBe(fallback);
      await installed(page);
      await roster(page);
      await context.setOffline(true);
      await page.reload();
      await roster(page);
      const screenshot = (mode: string) =>
        page.screenshot({
          path: info.outputPath(mode + ".png"),
          fullPage: true,
        });
      await screenshot("agents");
      await page.getByRole("link", { name: "Open Board" }).click();
      const square = (id: string) => page.locator('[data-square="' + id + '"]');
      await expect(square("a2").locator("img")).toBeVisible();
      const pieces = page.locator("[data-square] img");
      await expect(pieces).toHaveCount(32);
      expect(
        await pieces.evaluateAll(
          (images) =>
            new Set(
              images
                .filter((image) => (image as HTMLImageElement).naturalWidth > 0)
                .map((image) => image.getAttribute("src")),
            ).size,
        ),
      ).toEqual(12);
      await square("a2").click();
      await square("a3").click();
      await expect(square("a3").locator("[data-quality]")).toHaveAttribute(
        "aria-label",
        /Excellent|Good|Inaccuracy|Mistake|Blunder/,
        { timeout: 30_000 },
      );
      await screenshot("open");
      await page.getByRole("link", { name: "Vision" }).click();
      await page
        .getByRole("button", {
          name: await page.locator(".target").innerText(),
          exact: true,
        })
        .click();
      await expect(page.locator(".score strong")).toHaveText("1 / 1");
      await screenshot("vision");
      await page.getByRole("button", { name: "Clear activity" }).click();
      await page.reload();
      await expect(page.locator(".score strong")).toHaveText("0 / 0");
      await page.getByRole("link", { name: "Puzzles" }).click();
      await expect(
        page.getByRole("button", { name: "Next puzzle" }),
      ).toBeVisible();
      const move = await page.evaluate(async () => {
        const { id } = JSON.parse(
          localStorage.getItem("chesscape:/chesscape/:puzzles")!,
        ).value;
        return (await (await fetch("./puzzles.json")).json()).find(
          (p: { id: string }) => p.id === id,
        ).moves[1] as string;
      });
      await square(move.slice(0, 2)).click();
      await square(move.slice(2, 4)).click();
      if (move.length === 5)
        await page
          .getByRole("button", {
            name: { q: "queen", r: "rook", b: "bishop", n: "knight" }[move[4]]!,
            exact: true,
          })
          .click();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              JSON.parse(localStorage.getItem("chesscape:/chesscape/:puzzles")!)
                .value.answers[0],
          ),
        )
        .toBe(move);
      await screenshot("puzzles");
      await page.getByRole("link", { name: "Agents" }).click();
      await roster(page);
    },
  );

test("incomplete upgrade retains installation and activation cleans only this scope", async ({
  site,
  page,
  context,
}) => {
  await page.goto(site.url);
  await installed(page);
  const keys = () => page.evaluate(() => caches.keys());
  const [previous] = await keys();
  const foreign =
    "chesscape:" +
    encodeURIComponent(new URL("../other/", site.url).href) +
    ":old";
  await page.evaluate((name) => caches.open(name).then(() => {}), foreign);
  const nextDist = await mkdtemp(join(tmpdir(), "chesscape-upgrade-"));
  try {
    await cp(site.dist, nextDist, { recursive: true });
    const assets = join(nextDist, "assets");
    const chunks = (await readdir(assets)).filter((name) =>
      name.endsWith(".js"),
    );
    const entry = chunks.find((name) => name.startsWith("index-"))!;
    const vision = chunks.find((name) => name.startsWith("vision-"))!;
    const nextEntry = "index-updated.js",
      nextVision = "vision-updated.js";
    for (const file of [
      "index.html",
      ...chunks.map((name) => "assets/" + name),
    ]) {
      const path = join(nextDist, file);
      let source = (await readFile(path, "utf8"))
        .replaceAll(entry, nextEntry)
        .replaceAll(vision, nextVision);
      if (file === "assets/" + vision)
        source +=
          '\ndocument.documentElement.dataset.visionRelease = "updated";\n';
      await writeFile(path, source);
    }
    await rename(join(assets, entry), join(assets, nextEntry));
    await rename(join(assets, vision), join(assets, nextVision));
    execFileSync(process.execPath, ["scripts/offline.mjs"], {
      env: { ...process.env, CHESSCAPE_DIST: nextDist },
    });
    site.dist = nextDist;
    site.corrupt = true;
    async function update() {
      return page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const finished = new Promise<string>((done) =>
          registration.addEventListener(
            "updatefound",
            () => {
              const worker = registration.installing!;
              worker.addEventListener("statechange", () => {
                if (
                  worker.state === "redundant" ||
                  worker.state === "installed"
                )
                  done(worker.state);
              });
            },
            { once: true },
          ),
        );
        await registration.update();
        return finished;
      });
    }
    expect(await update()).toBe("redundant");
    expect((await keys()).sort()).toEqual([previous, foreign].sort());
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('[data-square="e2"] img')).toBeVisible();
    for (const path of [
      "ready",
      "agents",
      "agents/pip",
      "agent/pip/move",
      "unlisted",
      "puzzles.json?unknown",
    ]) {
      expect(
        await page.evaluate(
          async (path) =>
            fetch(path).then(
              () => true,
              () => false,
            ),
          path,
        ),
      ).toBe(false);
    }
    expect(
      await page.evaluate(() =>
        fetch("puzzles.json", { method: "POST" }).then(
          () => true,
          () => false,
        ),
      ),
    ).toBe(false);
    await context.setOffline(false);

    site.corrupt = false;
    expect(await update()).toBe("installed");
    // Observe cache activation without keeping an in-scope client alive.
    const observer = await context.newPage();
    await observer.goto(new URL("../observer", site.url).href);
    await context.setOffline(true);
    await page.getByRole("link", { name: "Vision" }).click();
    await expect(page.locator(".target")).toBeVisible();
    expect(
      await page.locator("html").getAttribute("data-vision-release"),
    ).toBeNull();
    expect(await keys()).toContain(previous);
    await page.close();
    const remaining = () => observer.evaluate(() => caches.keys());
    await expect.poll(remaining).not.toContain(previous);
    const current = await remaining();
    expect(current).toContain(foreign);
    expect(current).not.toContain(previous);
    expect(current).toHaveLength(2);
    const reopened = await context.newPage();
    await reopened.goto(site.url + "#vision");
    await expect(reopened.locator(".target")).toBeVisible();
    await expect(reopened.locator("html")).toHaveAttribute(
      "data-vision-release",
      "updated",
    );
  } finally {
    await rm(nextDist, { recursive: true, force: true });
  }
});

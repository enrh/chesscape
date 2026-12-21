import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import profiles from "../../docs/design/agents.json" with { type: "json" };

test.use({ serviceWorkers: "allow" });

test("release download contains the matching engine sources, network and instructions", async ({page, request}) => {
  await page.goto("./");
  await page.getByRole("link", {name: "Licenses and sources"}).click();
  const href = await page.getByRole("link", {name: /Download matching source/}).getAttribute("href");
  const response = await request.get(new URL(href!, page.url()).href);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toMatch(/gzip|octet-stream/);
  const archive = await response.body();
  const member = (file: string) => execFileSync("tar", ["-xzOf", "-", "stockfish.js-19.0.2/" + file], {input: archive, maxBuffer: 2_000_000});
  expect(createHash("sha256").update(member("src/nn-61e7af4bb97d.nnue")).digest("hex")).toBe("61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b");
  expect(member("build.js").length).toBeGreaterThan(1000);
  expect(member("REBUILD.txt").toString()).toContain("6.0.9");
});

test("subpath install covers unvisited modes and preserves active tabs across updates", async ({page, context, baseURL}) => {
  test.setTimeout(90000);
  let revision = 1;
  // Serve the real release under two independent scopes. Vary the worker version
  // and break one immutable asset to exercise the browser's update lifecycle.
  const server = createServer(async (req, res) => {
    try {
      const target = req.url || "/";
      const nested = target.startsWith("/two/nested/");
      const localRevision = target.startsWith("/one/") ? revision : 1;
      const path = target.replace(/^\/(one|two)(\/nested)?\//, "") || "index.html";
      if (path.startsWith("api/") || req.method !== "GET") { res.writeHead(503).end(); return; }
      if ((localRevision === 2 || nested) && path === "puzzles.json") { res.writeHead(200).end("broken"); return; }
      const upstream = await fetch(new URL(path, baseURL));
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/octet-stream");
      res.setHeader("Cache-Control", "no-store");
      if (path === "sw.js") res.end((await upstream.text()).replace("const version = '", "const version = '" + localRevision + "-"));
      else res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch { res.writeHead(500).end(); }
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as {port: number};
  const origin = "http://127.0.0.1:" + addr.port;
  const url = origin + "/one/";
  const rows: {id: string; rating: number; moves: string[]}[] = JSON.parse(readFileSync("../puzzles.json", "utf8"));
  try {
    await page.goto(origin + "/two/");
    await expect(page.getByText("Ready for offline use")).toBeVisible();
    await page.goto(origin + "/two/nested/");
    await expect(page.getByText("Offline download incomplete. Reload to retry.")).toBeVisible();
    await page.goto(url);
    await expect(page.getByText("Ready for offline use")).toBeVisible();
    const keys = () => page.evaluate(() => caches.keys());
    const original = await keys();
    expect(original).toHaveLength(2);
    const paths = await page.evaluate(async () => {
      const inventory = await (await fetch("inventory.json")).json();
      const name = (await caches.keys()).find(key => key.includes(encodeURIComponent(new URL(".", location.href).href)))!;
      const cache = await caches.open(name);
      return { actual: (await cache.keys()).map(request => new URL(request.url).pathname.slice(5)).sort(), expected: [...Object.keys(inventory.assets).filter(p => !p.startsWith("sources/")), "inventory.json"].sort() };
    });
    expect(paths.actual).toEqual(paths.expected);
    const update = () => page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      const state = new Promise<string>(resolve => reg.addEventListener("updatefound", () => {
        const worker = reg.installing!;
        worker.addEventListener("statechange", () => {
          if (["installed", "redundant"].includes(worker.state)) resolve(worker.state);
        });
      }, {once: true}));
      await reg.update();
      return state;
    });
    revision = 2;
    expect(await update()).toBe("redundant");
    expect(await keys()).toEqual(original);
    revision = 3;
    expect(await update()).toBe("installed");
    expect(await keys()).toHaveLength(3);
    const eligible = rows.filter(row => row.rating <= 550);
    await page.addInitScript(roll => { Math.random = () => roll; }, (eligible.findIndex(row => row.id === "haGiN") + 0.5) / eligible.length);
    await context.setOffline(true);
    for (const mode of ["vision", "puzzles", "agents", "open-board"]) {
      await page.goto(url + "#" + mode);
      await page.reload();
      if (mode === "vision") {
        const target = await page.locator(".tile").innerText();
        await page.locator('[data-square="' + target + '"]').click();
        await expect(page.getByRole("status")).toContainText("1 / 1");
      } else if (mode === "puzzles") {
        const id = await page.locator("aside small code").innerText();
        const moves = rows.find(row => row.id === id)!.moves;
        for (let i = 1; i < moves.length; i += 2) {
          for (const square of [moves[i].slice(0,2), moves[i].slice(2,4)]) await page.locator('[data-square="' + square + '"]').click();
        }
        await expect(page.getByRole("heading", {name: "Puzzle solved"})).toBeVisible();
      } else if (mode === "agents") {
        const roster = page.locator(".agent-roster");
        for (const profile of profiles.agents) {
          const card = roster.getByRole("button", {name: new RegExp("^" + profile.name + " Target Elo")});
          await card.click();
          for (const image of [card.locator("img"), roster.getByAltText(profile.appearance)])
            await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        }
      } else {
        for (const square of ["a2","a3"]) await page.locator('[data-square="' + square + '"]').click();
        await expect(page.locator(".destination .quality")).toHaveAccessibleName(/Excellent|Good|Inaccuracy|Mistake|Blunder/, {timeout:20000});
      }
    }
    await page.getByRole("link", {name:"Licenses and sources"}).click();
    for (const link of await page.locator('a[href]').all()) {
      const href = await link.getAttribute("href");
      if (href!.startsWith("http") || href!.includes("sources/") || href === "../") continue;
      expect(await page.evaluate(async h => (await fetch(h!)).ok, href)).toBe(true);
    }
    expect(await page.evaluate(async () => Promise.all([
      fetch("../api/agents"), fetch("../puzzles.json", {method:"POST"}), fetch("../sources/stockfish-19.0.2-matching-source.tar.gz"),
    ].map(response => response.then(() => false, () => true))))).toEqual([true,true,true]);
    // Leave the scope to let the waiting worker activate.
    await context.setOffline(false);
    await page.goto(origin + "/two/");
    await expect.poll(keys).toHaveLength(2);
    expect(await keys()).toContain(original.find(key => key.includes(encodeURIComponent("/two/"))));
    expect(await keys()).not.toContain(original.find(key => key.includes(encodeURIComponent("/one/"))));
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

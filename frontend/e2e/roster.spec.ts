import { expect, test } from "@playwright/test";
import source from "../../docs/design/agents.json" with { type: "json" };

const publicRoster = source.agents.map(({id, intro, name, elo, about}) => ({id, intro, name, elo, about}));
for (const width of [1280, 320]) test("browse and recover under a static subpath at " + width, async ({ page, baseURL }) => {
  await page.setViewportSize({width, height: 900});
  const prefix = "/roster-test/";
  const methods: string[] = [];
  let reachable = false;
  const record = JSON.stringify({version: 1, gameId: "fixture", revision: 1, agentId: "pip", color: "w", lastObservation: null, moves: ["e2e4"]});
  await page.addInitScript(({key, record}) => localStorage.setItem(key, record), {key: "chesscape:" + prefix + ":agents", record});
  await page.route("**/roster-test/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(prefix.length);
    if (path.startsWith("api/")) {
      methods.push(route.request().method() + " " + path);
      return route.fulfill(reachable ? {json: publicRoster} : {status: 404});
    }
    const response = await route.fetch({url: new URL(path || "index.html", baseURL).href});
    await route.fulfill({response});
  });
  await page.goto(prefix + "#agents");
  await expect(page.getByRole("status")).toHaveText("API unavailable");
  const roster = page.locator(".agent-roster");
  for (const profile of source.agents) {
    const card = roster.getByRole("button", {name: new RegExp("^" + profile.name + " Target Elo " + profile.elo)});
    await card.click();
    await expect(roster.getByText(profile.about, {exact: true})).toBeVisible();
    const art = roster.getByAltText(profile.appearance);
    await expect(art).toHaveCSS("image-rendering", "pixelated");
    for (const img of [art, card.locator("img")]) {
      await expect.poll(() => img.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  await expect(roster.getByRole("button")).toHaveCount(12);
  await expect(page.locator(".board")).toHaveCount(0);
  reachable = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const select = page.getByRole("button", {name: "Select Axiom"});
  await select.click();
  await expect(page.getByRole("button", {name: "Selected Axiom"})).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".board")).toHaveCount(0);
  expect(methods).toEqual(["GET api/agents", "GET api/agents"]);
  expect(await page.evaluate(key => localStorage.getItem(key), "chesscape:" + prefix + ":agents")).toBe(record);
});

test("probe failures, interval, offline and stale responses", async ({page}) => {
  await page.clock.install();
  await page.addInitScript(({profiles}) => {
    const original = window.fetch;
    const calls: {resolve: (value: Response) => void, options?: RequestInit}[] = [];
    Object.assign(window, {
      probeCalls: calls,
      reply(index: number, kind: string) {
        const data = kind === "mismatch" ? profiles.map(p => ({...p, about: "wrong"})) : profiles;
        calls[index].resolve(new Response(JSON.stringify(data), {
          status: kind === "status" ? 201 : 200,
          headers: {"Content-Type": kind === "html" ? "text/html" : "application/json"},
        }));
      },
    });
    window.fetch = (input, options) => String(input) === "./api/agents"
      ? new Promise(resolve => calls.push({resolve, options})) : original(input, options);
  }, {profiles: publicRoster});
  await page.goto("./#agents");
  type ProbeWindow = Window & {probeCalls: {options: RequestInit}[], reply: (index: number, kind: string) => void};
  const count = () => page.evaluate(() => (window as unknown as ProbeWindow).probeCalls.length);
  const reply = (index: number, kind: string) => page.evaluate(([i,k]) =>
    (window as unknown as ProbeWindow).reply(Number(i), String(k)), [index,kind]);
  const event = (name: string) => page.evaluate(e => window.dispatchEvent(new Event(e)), name);
  const heading = page.getByRole("heading", {name:"Choose an opponent"});
  const down = page.getByText("API unavailable");
  await expect.poll(count).toBe(1);
  await event("focus");
  await reply(1, "ok");
  await expect(heading).toBeVisible();
  await reply(0, "mismatch");
  await expect(heading).toBeVisible();
  for (const kind of ["html", "mismatch", "status"]) {
    await event("focus");
    await reply(await count()-1, kind);
    await expect(down).toBeVisible();
    await event("online");
    await reply(await count()-1, "ok");
    await expect(heading).toBeVisible();
  }
  const before = await count();
  await page.evaluate(() => Object.defineProperty(document, "hidden", { value: true, configurable: true }));
  await page.clock.fastForward(30000);
  expect(await count()).toBe(before);
  await page.evaluate(() => Reflect.deleteProperty(document, "hidden"));
  await page.clock.fastForward(30000);
  expect(await count()).toBe(before + 1);
  await expect(heading).toBeVisible();
  await page.clock.fastForward(5001);
  await expect(down).toBeVisible();
  await reply(before, "ok");
  await expect(down).toBeVisible();
  await event("online");
  await reply(await count()-1, "ok");
  await event("offline");
  await expect(down).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as ProbeWindow).probeCalls.every(c =>
    c.options.cache === "no-store" && c.options.redirect === "error"))).toBe(true);
});

test("rejects a redirect without following it", async ({page}) => {
  let redirects = 0;
  await page.route("**/api/agents", route => route.fulfill({status: 302, headers: {Location: "./target"}}));
  await page.route("**/api/target", route => { redirects++; return route.fulfill({json: publicRoster}); });
  await page.goto("./#agents");
  await expect(page.getByText("API unavailable")).toBeVisible();
  expect(redirects).toBe(0);
});

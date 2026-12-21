import { test as base, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import type { AddressInfo } from "node:net";

export async function staticServer(transform = (_path: string, bytes: Buffer) => bytes, roster?: () => string) {
  const root = resolve("dist");
  const types: Record<string, string> = {
    ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
    ".svg": "image/svg+xml", ".json": "application/json", ".wasm": "application/wasm",
    ".ttf": "font/ttf", ".png": "image/png",
  };
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      const match = /^\/(?:chesscape|second)\/(.*)$/.exec(path);
      if (!match) throw Error();
      if (roster && match[1] === "api/agents") {
        res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(roster());
        return;
      }
      const file = resolve(root, match[1] || "index.html");
      if (!file.startsWith(root + sep)) throw Error();
      const data = transform(path, await readFile(file));
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return {
    origin: "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    async close() {
      server.closeAllConnections();
      await new Promise<void>((done) => server.close(() => done()));
    },
  };
}

export const test = base.extend<{}, { site: string }>({
  site: [
    async ({}, use) => {
      const server = await staticServer();
      try { await use(server.origin + "/chesscape/"); }
      finally { await server.close(); }
    },
    { scope: "worker" },
  ],
});
export { expect };

import { defineConfig } from "vite";
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, ".staged");
export default defineConfig(async ({ command, mode }) => {
  if (mode !== "test") {
    await rm(publicDir, { recursive: true, force: true });
    await mkdir(publicDir, { recursive: true });
    await cp(
      resolve(root, "../docs/design/assets"),
      join(publicDir, "assets"),
      { recursive: true },
    );
    await cp(
      resolve(root, "../docs/design/tokens.css"),
      join(publicDir, "tokens.css"),
    );
    for (const name of (await readdir(join(root, "scripts/build"))).sort()) {
      if (name.endsWith(".mjs")) {
        const stage = await import(
          pathToFileURL(join(root, "scripts/build", name))
        );
        await stage.default({
          outDir: publicDir,
          root,
          development: command === "serve",
        });
      }
    }
  }
  return {
    base: "./",
    publicDir,
    server: {
      host: "127.0.0.1",
      port: Number(process.env.WEB_PORT) || 5173,
      proxy: {
        "/api/": {
          target: "http://127.0.0.1:" + (process.env.API_PORT || 8000),
          rewrite: (path) => path.slice(4),
        },
      },
    },
    test: {
      include: ["**/*.test.ts", "**/*.test.tsx"],
      exclude: ["**/node_modules/**", "**/dist/**"],
    },
  };
});

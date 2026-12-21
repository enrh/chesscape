import { defineConfig } from "vitest/config";
import { createLogger } from "vite";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const logger = createLogger();
const logError = logger.error.bind(logger);
logger.error = (message, options) => {
  if (message.includes("http proxy error:")) {
    logError("Chesscape API connection failed.");
    return;
  }
  logError(message, options);
};

export default defineConfig({
  customLogger: logger,
  plugins: [{
    name: "download-release-archives",
    configurePreviewServer({ middlewares, config }) {
      // Vite serves .gz as HTTP content encoding. These are downloadable archives.
      middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0] || "";
        if (!["GET", "HEAD"].includes(req.method || "") ||
            !/^\/(?:sources|notices\/images)\/[a-z0-9.-]+\.tar\.gz$/.test(path)) return next();
        try {
          const bytes = await readFile(join(config.root, config.build.outDir, path));
          res.writeHead(200, {"Content-Type": "application/gzip", "Content-Length": bytes.length});
          res.end(req.method === "HEAD" ? undefined : bytes);
        } catch { next(); }
      });
    },
  }],
  base: "./",
  preview: { proxy: {} },
  server: {
    proxy: {
      "^/api(?:[/?]|$)": {
        target: `http://127.0.0.1:${process.env.API_PORT || "8000"}`,
        rewrite: (path) => path.replace(/^\/api\/?/, "/"),
        proxyTimeout: 330_000,
        timeout: 335_000,
      },
    },
  },
  build: { outDir: process.env.BUILD_DIR || "dist" },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});

import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Connect, Plugin } from "vite";

/**
 * The hub's design system, read in place and never copied: the folder `gibber-hub/design-system`
 * beside one of this folder's parents (C:\Dev\gibber-hub from C:\Dev\games\drift-sim, or from a
 * worktree deep inside it). Undefined when it isn't on this machine; the design page is then plain.
 */
export const designSystemDir = (from = path.dirname(fileURLToPath(import.meta.url))): string | undefined => {
  for (let dir = from; ; dir = path.dirname(dir)) {
    const ds = path.join(dir, "gibber-hub", "design-system");
    if (existsSync(path.join(ds, "css", "tokens.css"))) return ds;
    if (path.dirname(dir) === dir) return undefined;
  }
};

const TYPES: Record<string, string> = {
  ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json",
};

/** Serves the design system at /design-system/ on the dev server and the preview, read live from the hub's folder. */
export const designSystem = (): Plugin => {
  const root = designSystemDir();
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    if (!root) return next();
    const file = path.join(root, decodeURIComponent((req.url ?? "/").split("?")[0]!));
    if (!file.startsWith(root + path.sep) || !existsSync(file) || !statSync(file).isFile()) return next();
    res.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream");
    res.setHeader("Cache-Control", "no-cache");
    createReadStream(file).pipe(res);
  };
  return {
    name: "design-system",
    configureServer: (server) => void server.middlewares.use("/design-system", serve),
    configurePreviewServer: (server) => void server.middlewares.use("/design-system", serve),
  };
};

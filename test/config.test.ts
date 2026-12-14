import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfigFromFile } from "vite";
import { describe, expect, it } from "vitest";

describe("the dev server's config", () => {
  it("is made of no file a page saves: Vite restarts when one of its config's files changes, which reloads every open page", async () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const config = await loadConfigFromFile({ command: "serve", mode: "development" }, path.join(root, "vite.config.ts"), root);
    const files = config!.dependencies.map((f) => path.relative(root, path.resolve(root, f)).replaceAll("\\", "/"));
    // It is reading the right list: the saves themselves are in it.
    expect(files).toContain("tuningSave.ts");
    expect(files.filter((f) => f.endsWith(".json"))).toEqual([]);
  });
});

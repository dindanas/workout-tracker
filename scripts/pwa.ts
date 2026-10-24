import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { Plugin } from "vite";
export function buildPwa(build: string, base: string): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  return {
    name: "workout-precache",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = resolve(root, config.build.outDir);
    },
    async closeBundle() {
      async function files(dir: string): Promise<string[]> {
        const entries = await readdir(dir, { withFileTypes: true });
        return (
          await Promise.all(
            entries.map((entry) =>
              entry.isDirectory()
                ? files(join(dir, entry.name))
                : [join(dir, entry.name)],
            ),
          )
        ).flat();
      }
      const assets = (await files(outDir))
        .filter((path) => !path.endsWith("sw.js"))
        .sort();
      const source = await readFile(
        join(root, "scripts/service-worker.js"),
        "utf8",
      );
      const hash = createHash("sha256").update(source);
      for (const asset of assets)
        hash.update(relative(outDir, asset)).update(await readFile(asset));
      const urls = assets.map(
        (path) => base + relative(outDir, path).split("\\").join("/"),
      );
      const replacements: Record<string, unknown> = {
        __APP_CACHE__: `workout-tracker-app-${hash.digest("hex").slice(0, 16)}`,
        __APP_BUILD__: build,
        __APP_BASE__: base,
        __APP_URLS__: urls,
      };
      const worker = source.replace(
        /__APP_(?:CACHE|BUILD|BASE|URLS)__/g,
        (token) => JSON.stringify(replacements[token]),
      );
      await writeFile(join(outDir, "sw.js"), worker);
    },
  };
}

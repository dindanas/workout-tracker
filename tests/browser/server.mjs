// Production-only fixture server: switch deployed builds without changing origin/storage.
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  realpathSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
const root = process.cwd();
const temp = realpathSync(mkdtempSync(join(tmpdir(), "workout-browser-")));
const buildB = join(temp, "build-b");
execFileSync(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build", "--outDir", buildB],
  {
    env: { ...process.env, BUILD_ID: "browser-build-b" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
const legacySource = join(temp, "legacy-source");
const baseline = "6904656b27dfcb95b9ced756e51ec9d6369d044b";
const files = execFileSync(
  "git",
  [
    "ls-tree",
    "-r",
    "--name-only",
    baseline,
    "--",
    "src",
    "public",
    "index.html",
    "vite.config.ts",
    "package.json",
  ],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
)
  .trim()
  .split("\n");
for (const file of files) {
  const target = join(legacySource, file);
  mkdirSync(resolve(target, ".."), { recursive: true });
  writeFileSync(
    target,
    execFileSync("git", ["show", `${baseline}:${file}`], {
      stdio: ["ignore", "pipe", "pipe"],
    }),
  );
}
symlinkSync(
  join(root, "node_modules"),
  join(legacySource, "node_modules"),
  "dir",
);
const legacy = join(temp, "legacy");
execFileSync(
  process.execPath,
  [
    join(root, "node_modules/vite/bin/vite.js"),
    "build",
    legacySource,
    "--outDir",
    legacy,
  ],
  {
    env: { ...process.env, GITHUB_ACTIONS: "true" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
const modes = { a: join(root, "dist"), b: buildB, legacy };
let mode = "a";
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};
createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/__test/")) {
    const target = url.pathname.split("/").at(-1);
    if (target in modes) mode = target;
    res.end(mode);
    return;
  }
  const relative =
    decodeURIComponent(url.pathname).replace(/^\/workout-tracker\//, "") ||
    "index.html";
  const file = resolve(
    modes[mode],
    relative.endsWith("/") ? relative + "index.html" : relative,
  );
  if (!file.startsWith(modes[mode] + "/")) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (!statSync(file).isFile()) throw new Error("not a file");
    res.writeHead(200, {
      "Content-Type": types[extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
}).listen(4173, "127.0.0.1");

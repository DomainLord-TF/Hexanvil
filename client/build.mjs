// Standalone client build: bundles index.html and everything it pulls in
// (src/main.tsx, styles, the ML-KEM bundle) into client/dist/ using Bun's
// bundler. No platform SDK is involved; any static file server can serve
// the output.
//
// Run from the repo root:  bun run build
// (Paths are resolved relative to this file, so the working directory
// does not matter.)

import { rm, cp, readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outdir = path.join(here, "dist");

await rm(outdir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [path.join(here, "index.html")],
  outdir,
  target: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

// Home-screen app: copy the manifest and icons, add their tags to the page,
// and write a service worker that precaches every built file.
await cp(path.join(here, "public"), outdir, { recursive: true });
const indexPath = path.join(outdir, "index.html");
const headTags = [
  '<link rel="manifest" href="./manifest.webmanifest">',
  '<meta name="theme-color" content="#06030d">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Hexanvil">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black">',
  '<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">',
  '<link rel="icon" type="image/png" sizes="32x32" href="./icons/favicon-32.png">',
].join("\n    ");
let html = await readFile(indexPath, "utf8");
html = html.replace(/\s*<!-- Empty inline icon[^>]*-->\s*<link rel="icon" href="data:," \/>/, "");
html = html.replace("</head>", "\n    " + headTags + "\n  </head>");
await writeFile(indexPath, html);

async function listFiles(dir, base = "") {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? base + "/" + e.name : e.name;
    if (e.isDirectory()) out.push(...(await listFiles(path.join(dir, e.name), rel)));
    else if (e.name !== "sw.js" && !e.name.endsWith(".svg")) out.push(rel);
  }
  return out.sort();
}
const files = await listFiles(outdir);
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(await readFile(path.join(outdir, f)));
const version = hash.digest("hex").slice(0, 16);
const precache = ["./", ...files.map((f) => "./" + f)];
const sw = (await readFile(path.join(here, "sw-template.js"), "utf8"))
  .replace("__VERSION__", version)
  .replace("__PRECACHE__", JSON.stringify(precache));
await writeFile(path.join(outdir, "sw.js"), sw);

console.log(`Built ${result.outputs.length} file(s) into client/dist/, plus the app manifest, icons and service worker ${version} (${precache.length} cached paths)`);

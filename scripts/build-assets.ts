#!/usr/bin/env bun
/* biome-ignore-all lint/suspicious/noConsole: CLI script */

/**
 * Build every client bundle in `src/server/services/bundles.ts` into `dist/assets`.
 *
 *   bun run scripts/build-assets.ts                     every bundle, minified (`bun run build`)
 *   bun run scripts/build-assets.ts --kind=js           scripts only (`build:client`)
 *   bun run scripts/build-assets.ts --kind=css          stylesheets only (`build:css`)
 *   bun run scripts/build-assets.ts --watch --kind=js   rebuild on change, unminified (`dev:client`)
 *
 * The list used to be spelled out in package.json, once for the build and again for the
 * watchers, and a third and fourth time in the server. A script can read the list; a
 * package.json command can't.
 *
 * Each bundle is its own `bun build`, with `--entry-naming` set to its `name`, so a source
 * in node_modules lands under the name the list gives it and two `index.ts` entries can't
 * write the same file. Nothing is shared between bundles, so separate builds produce the
 * same bytes the old single multi-entry command did.
 */
import { parseArgs } from "node:util";
import {
  ASSETS_DIR,
  BUNDLES,
  isStylesheet,
} from "../src/server/services/bundles";

const { values } = parseArgs({
  options: {
    watch: { type: "boolean", default: false },
    kind: { type: "string" },
  },
});

const kind = values.kind;
if (kind !== undefined && kind !== "js" && kind !== "css") {
  console.error(`--kind must be js or css, not "${kind}"`);
  process.exit(2);
}

const bundles = BUNDLES.filter(
  (bundle) => kind === undefined || isStylesheet(bundle) === (kind === "css"),
);

const command = (source: string, name: string): string[] => [
  process.execPath,
  "build",
  source,
  "--outdir",
  ASSETS_DIR,
  "--entry-naming",
  name,
  values.watch ? "--watch" : "--minify",
];

const children = bundles.map(({ source, name }) =>
  Bun.spawn(command(source, name), { stdout: "inherit", stderr: "inherit" }),
);

// `bun run --parallel --no-orphans` stops this process, not its children, so
// pass the signal on or the watchers outlive `bun run dev`.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    for (const child of children) child.kill(signal);
    process.exit(0);
  });
}

// One-shot: wait for every build and fail if any did. Watching: a watcher only
// exits when something is wrong, so stop the rest and report it.
const codes = await (values.watch
  ? Promise.race(children.map((child) => child.exited)).then((code) => {
      for (const child of children) child.kill();
      return [code];
    })
  : Promise.all(children.map((child) => child.exited)));

const failed = codes.find((code) => code !== 0);
if (failed !== undefined) process.exit(failed);

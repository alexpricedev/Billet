import { describe, expect, test } from "bun:test";
import { BUNDLES, type Bundle, isStylesheet, layoutBundles } from "./bundles";

// The name becomes the URL, and in production the fingerprinted URL has to
// match `HASHED_ASSET_PATTERN` in assets.ts or the bundle 404s there only.
const SERVABLE_NAME = /^[\w-]+\.(js|css)$/;

describe("BUNDLES", () => {
  test("every name is servable under /assets/", () => {
    expect(
      BUNDLES.map(({ name }) => name).filter(
        (name) => !SERVABLE_NAME.test(name),
      ),
    ).toEqual([]);
  });

  test("no two bundles write the same file", () => {
    const names = BUNDLES.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("a stylesheet is built from CSS and a script from code", () => {
    for (const bundle of BUNDLES) {
      expect(bundle.source.endsWith(".css"), bundle.name).toBe(
        isStylesheet(bundle),
      );
    }
  });

  // In memory, nothing written to dist/: a source path that moved fails here
  // rather than as a quiet 503 on the next page load.
  test("every source builds", async () => {
    for (const { source, name } of BUNDLES) {
      const result = await Bun.build({ entrypoints: [source], minify: true });
      expect(result.success, `${name} from ${source}`).toBe(true);
    }
  });
});

describe("package.json", () => {
  // The scripts read the list; a bundle spelled out in a command again is a
  // second copy that the list can't keep in step.
  test("builds through the bundle list, naming no entry point itself", async () => {
    const { scripts } = (await Bun.file("package.json").json()) as {
      scripts: Record<string, string>;
    };
    for (const script of [
      "build:client",
      "build:css",
      "dev:client",
      "dev:css",
    ]) {
      expect(scripts[script], script).toContain("scripts/build-assets.ts");
    }
    expect(
      Object.entries(scripts).filter(([, command]) =>
        /bun (--watch )?build /.test(command),
      ),
    ).toEqual([]);
  });
});

describe("layoutBundles", () => {
  const list = (on: boolean): Bundle[] => [
    { source: "a.ts", name: "a.js", inLayout: () => true },
    { source: "b.ts", name: "b.js" },
    { source: "c.ts", name: "c.js", inLayout: () => on },
    { source: "a.css", name: "a.css", inLayout: () => true },
  ];
  const names = (bundles: Bundle[]) => bundles.map(({ name }) => name);

  test("renders a bundle whose check passes, in list order", () => {
    expect(names(layoutBundles("js", list(true)))).toEqual(["a.js", "c.js"]);
  });

  test("leaves out a bundle whose check fails", () => {
    expect(names(layoutBundles("js", list(false)))).toEqual(["a.js"]);
  });

  test("leaves out a bundle with no check — a component loads it", () => {
    expect(names(layoutBundles("js", list(true)))).not.toContain("b.js");
  });

  test("splits stylesheets from scripts", () => {
    expect(names(layoutBundles("css", list(true)))).toEqual(["a.css"]);
  });

  test("asks the check on every call, so a flag flipped at runtime counts", () => {
    let on = false;
    const bundles: Bundle[] = [
      { source: "c.ts", name: "c.js", inLayout: () => on },
    ];
    expect(names(layoutBundles("js", bundles))).toEqual([]);
    on = true;
    expect(names(layoutBundles("js", bundles))).toEqual(["c.js"]);
  });

  test("core's layouts load main.css and main.js, and leave captcha.js to its widget", () => {
    expect(names(layoutBundles("css"))).toEqual(["main.css"]);
    expect(names(layoutBundles("js"))).toEqual(["main.js"]);
  });
});

// The client bundles, in one list. Everything that names a bundle reads it:
// `scripts/build-assets.ts` builds and watches each entry, `services/assets.ts`
// serves and fingerprints them, and the layouts render a tag for every entry
// whose `inLayout` check passes. Before this list those were four hand-kept
// copies, and a bundle missing from one failed quietly — a 404, or an unhashed
// URL in production.
//
// A package that ships browser code adds one entry here. Its `source` can sit
// in node_modules; its `name` must not collide with another entry's.
//
// Imports nothing, on purpose: the build script loads this file before any
// server code, so it must not reach `database.ts` or the env checks.

export interface Bundle {
  /** Entry point, relative to the repo root. */
  source: string;
  /** Output filename in `ASSETS_DIR`, served at `/assets/<name>`. */
  name: string;
  /**
   * When the layouts render this bundle's tag, checked on every render. A
   * stylesheet goes in the `<head>` of every layout; a script goes at the end
   * of `Layout`'s body only, since `ErrorLayout` and `BaseLayout` ship no
   * client JavaScript. Omit it for a bundle a component loads itself —
   * `captcha.js` is emitted by the captcha widget, on the login page only.
   */
  inLayout?: () => boolean;
}

// Fixed rather than configurable: an operator pointing it elsewhere would
// only break boot. `setAssetsDirForTest` in `assets.ts` is the test override.
export const ASSETS_DIR = "dist/assets";

const always = (): boolean => true;

export const BUNDLES: readonly Bundle[] = [
  { source: "src/client/main.ts", name: "main.js", inLayout: always },
  { source: "src/client/captcha.ts", name: "captcha.js" },
  { source: "src/client/style.css", name: "main.css", inLayout: always },
];

export const isStylesheet = (bundle: Bundle): boolean =>
  bundle.name.endsWith(".css");

/** The bundles a layout renders right now, stylesheets or scripts, in list order. */
export const layoutBundles = (
  kind: "css" | "js",
  bundles: readonly Bundle[] = BUNDLES,
): Bundle[] =>
  bundles.filter(
    (bundle) =>
      isStylesheet(bundle) === (kind === "css") &&
      (bundle.inLayout?.() ?? false),
  );

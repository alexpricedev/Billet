# Release note (for the release PR): one list for client bundles

Every client bundle is now named once, in `BUNDLES` (`src/server/services/bundles.ts`). The build
and dev watchers (`scripts/build-assets.ts`), `BUNDLE_FILENAMES`, production fingerprinting and the
layouts' stylesheet and script tags all read it. A bundle with an `inLayout` check is rendered by
the layouts when the check passes; without one, a component loads it (as the captcha widget does).
Built output is byte-identical to before.

Breaking changes: forks that edited `build:client`, `build:css`, `dev:client` or `dev:css` in
`package.json`, or `BUNDLE_FILENAMES`, to add an entry point should move it to an entry in
`BUNDLES`; `bundles.test.ts` now fails if a `package.json` script runs `bun build` itself. Forks
that edited the `main.css` `<link>` or `main.js` `<script>` in `layouts.tsx` should re-apply on top
of the loops that replace them.

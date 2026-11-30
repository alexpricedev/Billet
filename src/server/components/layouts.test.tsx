import { describe, expect, test } from "bun:test";
import { renderToString } from "preact-render-to-string";
import { ErrorLayout, Layout } from "./layouts";

describe("Layout", () => {
  const html = renderToString(
    <Layout title="Test" name="test" user={null}>
      <p>body</p>
    </Layout>,
  );

  // Every script the layout loads is same-origin, which is what lets the CSP
  // keep its script allowlist to 'self'. The marketing page's Lottie player
  // was the only third-party-shaped script and it left with the sales site.
  test("loads no cross-origin script", () => {
    expect(html).not.toMatch(/<script[^>]*src="https?:/);
    expect(html).toMatch(/<script type="module" src="\/assets\/main\.js"/);
  });

  // Both come from the bundle list in services/bundles.ts now; captcha.js is
  // in that list too but has no layout check, so only its widget loads it.
  test("renders the layout bundles from the bundle list", () => {
    expect(html).toContain('<link rel="stylesheet" href="/assets/main.css"');
    expect(html).not.toContain("/assets/captcha.js");
  });

  test("follows the OS colour scheme rather than pinning dark", () => {
    expect(html).toContain("color-scheme:light dark");
    expect(html).toContain('content="light dark"');
    expect(html).toMatch(/media="\(prefers-color-scheme: dark\)"/);
  });
});

describe("ErrorLayout", () => {
  const html = renderToString(
    <ErrorLayout title="Not found">
      <p>body</p>
    </ErrorLayout>,
  );

  // A script bundle with a layout check still stays off error pages, which
  // must render with the app degraded.
  test("keeps the stylesheet and ships no script", () => {
    expect(html).toContain('<link rel="stylesheet" href="/assets/main.css"');
    expect(html).not.toMatch(/<script[^>]*src=/);
  });
});

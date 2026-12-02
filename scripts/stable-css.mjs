#!/usr/bin/env node
/**
 * scripts/stable-css.mjs — postbuild step.
 *
 * zfb emits the page-wide stylesheet as `dist/assets/styles-<hash>.css`.
 * Since 8.1.0 the production router injects a `<link>` for it into
 * managed SSR HTML (a JSX result or `htmlPage(...)`). A page can opt
 * out with `injectHeadAssets = false` (zudo-front-builder#4914); that
 * flag still rewrites known stable asset URLs, and it does not apply
 * to a raw `Response`. Strings and raw `Response` results are never
 * touched.
 *
 * Every route here returns a raw `Response` (`lib/render.ts`
 * `htmlResponse`, plus 303 redirects) so one handler can branch on
 * method, set cookies, and redirect. The router therefore neither
 * injects the hashed link nor rewrites a URL inside the body.
 * `injectHeadAssets = false` would not replace this copy.
 *
 * The layout links a STABLE path — `/assets/app.css` — and this script
 * copies the hashed build output to that fixed name so the path always
 * resolves. The original hashed file is left in place
 * (long-term-cacheable); the stable copy is the handle the SSR layout
 * needs.
 */

import { copyFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = join(repoRoot, "dist", "assets");

const cssFiles = readdirSync(assetsDir).filter(
  (name) => name.startsWith("styles-") && name.endsWith(".css"),
);

if (cssFiles.length !== 1) {
  console.error(
    `[stable-css] expected exactly one dist/assets/styles-*.css, found ${cssFiles.length}: ${cssFiles.join(", ")}`,
  );
  process.exit(1);
}

const src = join(assetsDir, cssFiles[0]);
const dest = join(assetsDir, "app.css");
copyFileSync(src, dest);
console.log(`[stable-css] ${cssFiles[0]} -> assets/app.css`);

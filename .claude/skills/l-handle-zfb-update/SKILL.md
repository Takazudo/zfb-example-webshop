---
name: l-handle-zfb-update
description: >-
  Update the zfb upstream dependencies (@takazudo/zfb +
  @takazudo/zfb-adapter-cloudflare + @takazudo/zfb-runtime) to the latest
  stable "latest" dist-tag release, review the upstream changes between
  versions, and adapt this project's code if needed. Use when: (1) User says
  'update zfb', 'bump zfb', 'zfb update', or 'handle zfb update', (2) A new zfb
  release is out and this example webshop should track it.
user-invocable: true
argument-hint: "[target-version, e.g. 2.3.0 — omit to use latest]"
---

# Handle zfb Update

Update `@takazudo/zfb`, `@takazudo/zfb-adapter-cloudflare`, and
`@takazudo/zfb-runtime` to the latest stable release, check what changed
upstream, and adapt this project's code when an upstream change touches a
feature this webshop actually uses.

Upstream repo: `Takazudo/zudo-front-builder` (monorepo; the npm packages live
under `packages/`). Every release has a `v<version>` tag and a GitHub release
with detailed notes.

## Step 0: Preconditions

`package.json` and `pnpm-lock.yaml` must be clean (`git status --short` shows
neither). If either has uncommitted changes, stop and ask the user before
touching them.

## Step 1: Resolve current and target versions

```bash
CURRENT=$(node -p "require('./package.json').dependencies['@takazudo/zfb']")
TARGET=$(npm view @takazudo/zfb dist-tags.latest)
```

- First assert the three zfb deps in `package.json` are **lockstep and
  exact-pinned** — `@takazudo/zfb`, `@takazudo/zfb-adapter-cloudflare`, and
  `@takazudo/zfb-runtime` must all read the same bare version (no `^`/`~`).
  If they disagree, something earlier went wrong — stop and ask the user.
- **Always resolve the target from the `latest` dist-tag, never `next`** —
  this project tracks the zfb stable line. The `next` prerelease line this
  project used to follow has **ended**: it stopped at `1.1.0-next.1`, a
  prerelease of `1.1.0`, which has since shipped as stable. The `next`
  dist-tag is therefore frozen on a version that is *older* than released
  stable, and following it would pin a prerelease of an already-released
  version. zfb graduated `0.1.0-next.99` → `1.0.0` and now ships stable
  releases, so `latest` is the correct source.
- If the user passed a version argument, use it as `TARGET` instead.
- Verify `TARGET` exists for **all three** packages:
  `npm view "@takazudo/zfb@$TARGET" version`,
  `npm view "@takazudo/zfb-adapter-cloudflare@$TARGET" version`, and
  `npm view "@takazudo/zfb-runtime@$TARGET" version`. **If the adapter or
  runtime lacks `TARGET`, STOP and ask the user — never bump zfb ahead of
  its adapter.** A zfb/adapter version skew breaks the `dist/_worker.js`
  emission contract that every SSR route here depends on.
- **If `CURRENT` equals `TARGET`: report "already at the latest stable
  (<version>)" and STOP.**
- **If `TARGET` is older than `CURRENT`** (possible with an explicit version
  argument): that is a downgrade — stop and ask the user to confirm before
  proceeding. The enumeration step below detects this case.

## Step 2: Review upstream changes BEFORE bumping

Enumerate every version between `CURRENT` (exclusive) and `TARGET` (inclusive)
from npm's publish-ordered version list — do NOT sort version strings
lexically; prerelease numbers like `next.9` vs `next.10` sort wrong as text:

```bash
node -e '
const vs = JSON.parse(process.argv[1]);
const cur = vs.indexOf(process.argv[2]), tgt = vs.indexOf(process.argv[3]);
if (tgt < 0) { console.error("target not found"); process.exit(1); }
if (cur >= 0 && tgt <= cur) { console.error("target is not newer than current — downgrade or same"); process.exit(1); }
console.log(vs.slice(cur + 1, tgt + 1).join("\n"));
' "$(npm view @takazudo/zfb versions --json)" "$CURRENT" "$TARGET"
```

Read the release notes for EVERY enumerated version, not just the target's:

```bash
gh release view "v<version>" --repo Takazudo/zudo-front-builder --json body -q '.body'
```

If a release has no notes, fall back to the commit list:

```bash
gh api "repos/Takazudo/zudo-front-builder/compare/v<prev>...v<version>" \
  --jq '.commits[].commit.message' | head -40
```

(Both commands target the upstream repo explicitly — never drop the
`--repo` / full-path argument or gh falls back to this demo repo.)

**Fail closed:** if the upstream changes cannot be reviewed at all (gh
unauthenticated/rate-limited AND no readable release notes), stop and ask the
user — never bump blind.

Flag anything that touches a surface this project uses:

| Upstream surface | Where this project uses it |
| --- | --- |
| `defineConfig` schema (`@takazudo/zfb/config`) | `zfb.config.ts` — `base`, `wind` (spec, reset, tokens, breakpoints), `adapter`. No `collections`: the catalogue lives in D1 |
| zudo-react (`@takazudo/zfb/zudo-react`, `@takazudo/zfb/zudo-react/server`) | JSX in every `.tsx` (`tsconfig.json` `jsxImportSource`); `Child` types in `layouts/` + `lib/render.ts`; `lib/render.ts` calls the named `renderToString` (no doctype emitted — the helper prefixes `<!DOCTYPE html>`). Intrinsic attributes use HTML spellings (`charset`, `minlength`) |
| zudo-wind (utility language, reset, token schema, catalog) | every `class="…"` in `pages/`, `components/`, `layouts/`; `wind.tokens` in `zfb.config.ts`; `styles/global.css` (authored `:root` colours referenced by the colour tokens, `var(--zw-font-size-body)`, authored `backdrop-blur` class, reserved via `wind.authoredClasses`). Catalog or reset changes can silently change the rendered shop |
| Cloudflare adapter (`@takazudo/zfb-adapter-cloudflare`) | `getCloudflareContext<Env>()` imported by every page under `pages/`; emits `dist/_worker.js` + `dist/_zfb_inner.mjs`; `wrangler.toml` contract (`nodejs_compat`, `pages_build_output_dir`, `DB` binding → `env.DB`) |
| SSR page contract (`prerender = false`, required `frontmatter` export, pages returning `Response`) | every file under `pages/` (all routes are SSR); `lib/render.ts` (`htmlResponse`) |
| Runtime page router (`@takazudo/zfb-runtime`) | zfb bundles the runtime's `createPageRouter` into `dist/_zfb_inner.mjs` as the Worker fetch handler — every `prerender = false` route here dispatches through it, so review router / `Response`-contract changes. Islands / client-router features are unused (no islands in this project) |
| CSS pipeline | `styles/global.css` (authored layers; no Tailwind directives — any leftover one is a ZW009 build error); emitted `dist/assets/styles-<hash>.css`; `scripts/stable-css.mjs` asserts exactly ONE `styles-*.css` and copies it to `assets/app.css`; `layouts/shop-layout.tsx` hard-codes `/assets/app.css` as the consumer. 8.1 `injectHeadAssets = false` (#4914) opts JSX / `htmlPage(...)` SSR results out of automatic head tags; it does not apply to a raw `Response`, which is what every route here returns, so the stable copy stays |
| CLI commands (`zfb dev/build/preview/check`) | `package.json` scripts (`dev`, `build`, `preview`, `typecheck`, `dev:cf`) |
| Node.js engine | `package.json` `engines.node` is `>=26.13.1` and CI pins Node 26.13.1 / pnpm 12.26.0, matching `zudo-front-builder`. zfb 5.0+ only requires `>=24.0.0`; keep this repo aligned with the upstream Node/pnpm pins |
| Documented behavior (commands, build output shape) | `README.md` hard-codes the command table, the "no static HTML, only a worker" architecture description, and the upgrade procedure |

Content collections, pagination, dynamic routes (`paths()` /
`getStaticProps()`), and the Markdown/MDX pipeline are **not used** in this
project — upstream changes there need no action.

**Rule: adapt only if this project actually uses the changed feature.**
Internal zfb changes (Rust internals, docs, features this shop does not use) need
no action — note them in the report and move on.

### Major versions are migrations

If `TARGET` crosses a **major** version (e.g. 2.x → 3.0), stop treating it as
a version bump. Read the upstream migration guides first
(`docs/src/content/docs/guides/migrating-to-v3.mdx` and the zudo-react /
zudo-wind guides at the `v<TARGET>` tag). Plan the code, config and CSS changes.
The Step 5 **parity checks are then mandatory**, not optional. The 2.15 → 3.0
migration replaced Preact with zudo-react and Tailwind v4 with zudo-wind, and
ported the `@theme` token set to `wind.tokens`.

## Step 3: Bump all three packages

```bash
pnpm add -E "@takazudo/zfb@$TARGET" "@takazudo/zfb-adapter-cloudflare@$TARGET" "@takazudo/zfb-runtime@$TARGET"
```

- `-E` keeps the repo's **exact pin, no caret** convention — this repo
  deliberately moved off `^` pins so the example tracks one known-good zfb
  version; keep it that way.
- All three packages must land on the **same** version.
- Commit `package.json` AND `pnpm-lock.yaml` together — CI installs with
  `pnpm install --frozen-lockfile` and fails on a stale lockfile.
- pnpm is the package manager here — npm is only for reading registry
  metadata in Steps 1-2.

## Step 4: Adapt project code (if Step 2 flagged anything)

Apply whatever the flagged release notes require — config schema migrations,
renamed/changed APIs, adapter context changes, changed CSS emission, etc.
Update `README.md` if commands or the build output shape changed. If nothing
was flagged, skip this step.

If the bump crosses a release that changes
`@takazudo/zfb-adapter-cloudflare`, plan to manually re-test the catalogue
(`/`) and `/cart` after deploy — those SSR-D1 routes depend on the adapter's
Worker binding thread (this caveat is also in `README.md`).

## Step 5: Verify

Clean generated output first so a stale `dist/` cannot mask failures, then
build:

```bash
rm -rf ./dist ./.zfb ./.zfb-build
pnpm build       # zfb build && node scripts/stable-css.mjs
pnpm typecheck   # zfb check (tsc --noEmit) passes
```

`pnpm build` is two steps: `zfb build`, then `scripts/stable-css.mjs`, which
exits 1 unless `dist/assets/` contains exactly one `styles-*.css`. An
upstream CSS-emission change (renamed prefix, code-split CSS, zfb starting to
inject the stylesheet link into SSR output) therefore surfaces as a
**stable-css error, not a zfb error** — map that failure back upstream
instead of debugging the script.

Then inspect `dist/`:

- `dist/_worker.js` and `dist/_zfb_inner.mjs` emitted (this shop is 100% SSR
  — the build must produce NO static HTML pages)
- exactly one `dist/assets/styles-*.css`, copied to `dist/assets/app.css`
  (the path `layouts/shop-layout.tsx` links)
- `dist/assets/app.css` is byte-identical to that `styles-*.css`
- `pnpm exec zfb wind audit` shows no dead classes and no conflicts. Its
  `auditInfo` lines for import paths and URLs are lexer noise
  (zudo-front-builder#3370)

Optional for a minor bump, **mandatory for a major one**: a D1-backed check.
Every route reads `env.DB`, so it needs wrangler, not `pnpm dev`. For
day-to-day work `pnpm dev:cf` is enough (it applies local migrations into the
repo's `.wrangler`, builds, and serves on port 8788):

```bash
pnpm dev:cf   # then: / and /login return 200; unauthenticated /cart returns 303 → /login
```

For a **parity check** that mutates data (signup, cart, checkout), use an
isolated local D1 instead of the repo's `.wrangler`, and never `--remote`.
Check out the previous version in a separate git worktree and serve both side
by side on explicit free ports. Each version gets its own `--persist-to` dir,
and each dir is used for both the migrate and the dev steps:

```bash
pnpm exec wrangler d1 migrations apply webshop --local --persist-to "$STATE_DIR"
pnpm exec wrangler dev --local --ip 127.0.0.1 --port "$PORT" --inspector-port "$INSPECT_PORT" --persist-to "$STATE_DIR"
SMOKE_URL="http://127.0.0.1:$PORT/" node scripts/smoke.mjs   # ALWAYS pass a local SMOKE_URL
```

Then drive the same signup → cart → checkout → order → logout sequence
against both, and compare:

- status, `location` and `set-cookie`;
- the rendered DOM;
- responsive screenshots and computed styles, on both sides of the 640px and
  768px breakpoints.

Kill every server you started by port: wrangler **and** its workerd child.

**Never run `scripts/smoke.mjs` without `SMOKE_URL`.** Its default target is
the production custom domain.

Never run `pnpm dev` and `pnpm dev:cf` at the same time — `pnpm dev`'s
`predev` step wipes the `dist/` that `wrangler pages dev` is actively
serving (see `README.md`).
(`wrangler dev` here, not the old `wrangler pages dev`.)

If verification fails, map the failure back to the release notes from Step 2 —
it usually points at an upstream change that needs a project-side adaptation
(return to Step 4).

## Step 6: Report

Summarize for the user:

- Versions traversed (e.g. `2.1.0 → 2.3.0`)
- Notable upstream changes per release (one line each)
- Adaptations made to project code (or "none needed")
- Verification results (build output inspection, typecheck, smoke test)
